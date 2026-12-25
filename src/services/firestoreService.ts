import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  auth,
  db,
  generateFirestoreId,
  handleFirestoreError,
  OperationType,
} from "../firebase";
import type {
  AnalysisPayload,
  Candidate,
  CandidateStatus,
  ClientAudioMetrics,
  ClientVideoMetrics,
  MediaKind,
  RecruiterDecision,
  StoredMediaReport,
} from "../types";

function toIsoString(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === "string") return value;
  return new Date().toISOString();
}

function clip(value: string | undefined | null, max: number): string {
  return String(value ?? "").trim().slice(0, max);
}

export async function listCandidates(uid: string): Promise<Candidate[]> {
  const path = "candidates";
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        fullName: String(data.fullName || ""),
        roleTitle: String(data.roleTitle || ""),
        email: String(data.email || ""),
        status: (data.status as CandidateStatus) || "nouveau",
        notes: String(data.notes || ""),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      } satisfies Candidate;
    });
    return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCandidate(input: {
  fullName: string;
  roleTitle: string;
  email?: string;
  notes?: string;
}): Promise<Candidate> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error("Utilisateur non connecté.");
  }

  const fullName = clip(input.fullName, 120);
  const roleTitle = clip(input.roleTitle, 120);
  if (fullName.length < 2) {
    throw new Error("Le nom du candidat doit contenir au moins 2 caractères.");
  }
  if (roleTitle.length < 1) {
    throw new Error("Veuillez indiquer le poste visé.");
  }

  const id = generateFirestoreId("cand");
  const path = `candidates/${id}`;
  const nowIso = new Date().toISOString();

  const payload = {
    ownerId: uid,
    fullName,
    roleTitle,
    email: clip(input.email, 160),
    status: "nouveau" as CandidateStatus,
    notes: clip(input.notes, 1000),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "candidates", id), payload);
    return {
      id,
      ownerId: uid,
      fullName,
      roleTitle,
      email: payload.email,
      status: "nouveau",
      notes: payload.notes,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCandidateStatus(
  candidateId: string,
  status: CandidateStatus
): Promise<void> {
  const path = `candidates/${candidateId}`;
  try {
    await updateDoc(doc(db, "candidates", candidateId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCandidateById(candidateId: string): Promise<void> {
  const path = `candidates/${candidateId}`;
  try {
    await deleteDoc(doc(db, "candidates", candidateId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function listReports(uid: string): Promise<StoredMediaReport[]> {
  const path = "reports";
  try {
    const q = query(
      collection(db, path),
      where("ownerId", "==", uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        candidateId: String(data.candidateId || ""),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
        fileName: String(data.fileName || ""),
        fileSizeBytes: Number(data.fileSizeBytes || 0),
        mimeType: String(data.mimeType || ""),
        mediaType: (data.mediaType as MediaKind) || "video",
        durationSec: Number(data.durationSec || 0),
        sha256: String(data.sha256 || ""),
        candidateName: String(data.candidateName || ""),
        roleTitle: String(data.roleTitle || ""),
        recruiterContext: String(data.recruiterContext || ""),
        analysisMode:
          data.analysisMode === "frames_and_metrics"
            ? "frames_and_metrics"
            : "native_media",
        analysis: {
          verdict: data.verdict,
          riskLevel: data.riskLevel,
          confidenceScore: Number(data.confidenceScore || 0),
          executiveSummary: String(data.executiveSummary || ""),
          signals: Array.isArray(data.signals) ? data.signals : [],
          technicalChecks: Array.isArray(data.technicalChecks)
            ? data.technicalChecks
            : [],
          transcriptExcerpt: String(data.transcriptExcerpt || ""),
          interviewQuestions: Array.isArray(data.interviewQuestions)
            ? data.interviewQuestions
            : [],
          limitations: String(data.limitations || ""),
        } as AnalysisPayload,
        audioMetrics: (data.audioMetrics as ClientAudioMetrics | null) ?? null,
        videoMetrics: (data.videoMetrics as ClientVideoMetrics | null) ?? null,
        previewFrames: [],
        decision: (data.decision as RecruiterDecision) || "en_attente",
        privateNotes: String(data.privateNotes || ""),
        followUpHistory: [],
      } satisfies StoredMediaReport;
    });
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createReport(input: {
  candidate: Candidate;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  mediaType: MediaKind;
  durationSec: number;
  sha256: string;
  recruiterContext: string;
  analysisMode: "native_media" | "frames_and_metrics";
  analysis: AnalysisPayload;
  audioMetrics: ClientAudioMetrics | null;
  videoMetrics: ClientVideoMetrics | null;
  previewFrames: Array<{ timestampSec: number; dataUrl: string }>;
}): Promise<StoredMediaReport> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error("Utilisateur non connecté.");
  }

  const id = generateFirestoreId("rep");
  const path = `reports/${id}`;
  const nowIso = new Date().toISOString();

  const safeSignals = (input.analysis.signals || []).slice(0, 12).map((s, i) => ({
    id: clip(s.id || `sig-${i + 1}`, 64),
    category: s.category,
    title: clip(s.title, 140),
    severity: s.severity,
    timestampStart: Number.isFinite(s.timestampStart) ? Math.max(0, s.timestampStart) : 0,
    timestampEnd: Number.isFinite(s.timestampEnd)
      ? Math.max(0, s.timestampEnd)
      : Math.max(0, s.timestampStart || 0),
    description: clip(s.description, 800),
    evidenceDetail: clip(s.evidenceDetail, 600),
    verificationAdvice: clip(s.verificationAdvice, 600),
  }));

  const safeChecks = (input.analysis.technicalChecks || [])
    .slice(0, 12)
    .map((c) => ({
      label: clip(c.label, 120),
      status: c.status,
      detail: clip(c.detail, 500),
    }));

  const safeQuestions = (input.analysis.interviewQuestions || [])
    .slice(0, 8)
    .map((q) => clip(q, 400));

  const safeScore = Math.max(
    0,
    Math.min(100, Math.round(Number(input.analysis.confidenceScore || 0)))
  );

  // Store compact acoustic metrics (waveform capped at 160 small floats)
  const compactAudio = input.audioMetrics
    ? {
        sampleRate: Math.round(input.audioMetrics.sampleRate),
        channels: Math.round(input.audioMetrics.channels),
        durationSec: Number(input.audioMetrics.durationSec.toFixed(2)),
        silenceRatio: Number(input.audioMetrics.silenceRatio.toFixed(4)),
        dynamicRangeDb: Number(input.audioMetrics.dynamicRangeDb.toFixed(2)),
        peakLevelDb: Number(input.audioMetrics.peakLevelDb.toFixed(2)),
        rmsLevelDb: Number(input.audioMetrics.rmsLevelDb.toFixed(2)),
        zeroCrossingRate: Number(input.audioMetrics.zeroCrossingRate.toFixed(4)),
        highFreqCutoffRatio: Number(
          input.audioMetrics.highFreqCutoffRatio.toFixed(4)
        ),
        bandEnergies: input.audioMetrics.bandEnergies,
        waveformPeaks: input.audioMetrics.waveformPeaks
          .slice(0, 160)
          .map((p) => Number(Number(p || 0).toFixed(3))),
      }
    : null;

  const docData = {
    ownerId: uid,
    candidateId: input.candidate.id,
    candidateName: clip(input.candidate.fullName, 120),
    roleTitle: clip(input.candidate.roleTitle, 120),
    fileName: clip(input.fileName, 180) || "media_candidat",
    fileSizeBytes: Math.max(0, Math.round(input.fileSizeBytes)),
    mimeType: clip(input.mimeType, 80),
    mediaType: input.mediaType,
    durationSec: Math.max(0, Number(input.durationSec.toFixed(2))),
    sha256: clip(input.sha256, 64),
    analysisMode: input.analysisMode,
    verdict: input.analysis.verdict,
    riskLevel: input.analysis.riskLevel,
    confidenceScore: safeScore,
    executiveSummary: clip(input.analysis.executiveSummary, 2500),
    signals: safeSignals,
    technicalChecks: safeChecks,
    transcriptExcerpt: clip(input.analysis.transcriptExcerpt, 2500),
    interviewQuestions: safeQuestions,
    limitations: clip(input.analysis.limitations, 1500),
    recruiterContext: clip(input.recruiterContext, 800),
    decision: "en_attente" as RecruiterDecision,
    privateNotes: "",
    audioMetrics: compactAudio,
    videoMetrics: input.videoMetrics ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, "reports", id), docData);
    return {
      id,
      ownerId: uid,
      candidateId: input.candidate.id,
      createdAt: nowIso,
      updatedAt: nowIso,
      fileName: docData.fileName,
      fileSizeBytes: docData.fileSizeBytes,
      mimeType: docData.mimeType,
      mediaType: docData.mediaType,
      durationSec: docData.durationSec,
      sha256: docData.sha256,
      candidateName: docData.candidateName,
      roleTitle: docData.roleTitle,
      recruiterContext: docData.recruiterContext,
      analysisMode: docData.analysisMode,
      analysis: {
        verdict: docData.verdict,
        riskLevel: docData.riskLevel,
        confidenceScore: docData.confidenceScore,
        executiveSummary: docData.executiveSummary,
        signals: safeSignals,
        technicalChecks: safeChecks,
        transcriptExcerpt: docData.transcriptExcerpt,
        interviewQuestions: safeQuestions,
        limitations: docData.limitations,
      },
      audioMetrics: compactAudio,
      videoMetrics: input.videoMetrics ?? null,
      previewFrames: input.previewFrames,
      decision: "en_attente",
      privateNotes: "",
      followUpHistory: [],
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateReportDecisionAndNotes(
  reportId: string,
  decision: RecruiterDecision,
  privateNotes: string
): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, "reports", reportId), {
      decision,
      privateNotes: clip(privateNotes, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReportById(reportId: string): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await deleteDoc(doc(db, "reports", reportId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
