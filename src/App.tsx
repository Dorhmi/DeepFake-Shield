import { useEffect, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import { Loader2, Menu } from "lucide-react";
import { Sidebar, type AppRoute } from "./components/Sidebar";
import { LoginView } from "./components/LoginView";
import {
  WorkflowStepper,
  type WorkflowStepNumber,
} from "./components/WorkflowStepper";
import { CandidateStepView } from "./components/CandidateStepView";
import { MediaDropzone } from "./components/MediaDropzone";
import { AnalysisReportView } from "./components/AnalysisReportView";
import { HistoryView } from "./components/HistoryView";
import { VerificationGuideView } from "./components/VerificationGuideView";
import {
  auth,
  signOutRecruiter,
  testFirestoreConnection,
} from "./firebase";
import {
  createCandidate,
  createReport,
  deleteCandidateById,
  deleteReportById,
  listCandidates,
  listReports,
  updateCandidateStatus,
  updateReportDecisionAndNotes,
} from "./services/firestoreService";
import type {
  Candidate,
  CandidateStatus,
  FollowUpMessage,
  MediaKind,
  RecruiterDecision,
  StoredMediaReport,
} from "./types";
import {
  MAX_NATIVE_AUDIO_BYTES,
  MAX_NATIVE_VIDEO_BYTES,
  analyzeAudioTrack,
  computeSha256,
  createThumbnailFrames,
  extractVideoFramesAndMetrics,
  fileToBase64,
  getMediaDuration,
  inferMimeType,
} from "./utils/mediaAnalysis";

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  const [route, setRoute] = useState<AppRoute>("analyze");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Firestore-backed collections
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [reports, setReports] = useState<StoredMediaReport[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Active 5-step workflow state
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(
    null
  );
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [activeMediaUrl, setActiveMediaUrl] = useState<string | null>(null);
  const activeMediaUrlRef = useRef<string | null>(null);

  // Step 3 upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaKind, setMediaKind] = useState<MediaKind | null>(null);
  const [recruiterContext, setRecruiterContext] = useState("");

  // Step 4 analysis state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisStageIndex, setAnalysisStageIndex] = useState(0);
  const [analysisStageLabel, setAnalysisStageLabel] = useState("");
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // Debounce timer for private notes writes (Quota Efficiency)
  const noteSaveTimersRef = useRef<Map<string, number>>(new Map());

  useEffect(() => {
    void testFirestoreConnection();
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => {
      unsubscribe();
      if (activeMediaUrlRef.current) {
        URL.revokeObjectURL(activeMediaUrlRef.current);
      }
      noteSaveTimersRef.current.forEach((timerId) =>
        window.clearTimeout(timerId)
      );
    };
  }, []);

  // Load recruiter's candidates and reports once authenticated
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) {
      setCandidates([]);
      setReports([]);
      setSelectedCandidateId(null);
      setActiveReportId(null);
      return;
    }

    let cancelled = false;
    setDataLoading(true);
    setDataError(null);

    Promise.all([listCandidates(uid), listReports(uid)])
      .then(([loadedCandidates, loadedReports]) => {
        if (cancelled) return;
        setCandidates(loadedCandidates);
        setReports(loadedReports);
      })
      .catch(() => {
        if (cancelled) return;
        setDataError(
          "Impossible de charger vos dossiers pour le moment. Vérifiez votre connexion et réessayez."
        );
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, user?.uid]);

  const setManagedMediaUrl = (url: string | null) => {
    if (activeMediaUrlRef.current && activeMediaUrlRef.current !== url) {
      URL.revokeObjectURL(activeMediaUrlRef.current);
    }
    activeMediaUrlRef.current = url;
    setActiveMediaUrl(url);
  };

  const selectedCandidate =
    selectedCandidateId != null
      ? candidates.find((c) => c.id === selectedCandidateId) ?? null
      : null;

  const activeReport =
    activeReportId != null
      ? reports.find((r) => r.id === activeReportId) ?? null
      : null;

  const currentStep: WorkflowStepNumber = isAnalyzing
    ? 4
    : activeReport
    ? 5
    : selectedCandidate
    ? 3
    : 2;

  const handleStartNewAnalysis = () => {
    setActiveReportId(null);
    setManagedMediaUrl(null);
    setSelectedCandidateId(null);
    setSelectedFile(null);
    setMediaKind(null);
    setRecruiterContext("");
    setAnalysisError(null);
    setRoute("analyze");
  };

  const handleSelectCandidate = (
    candidate: Candidate,
    proceedToUpload: boolean
  ) => {
    setSelectedCandidateId(candidate.id);
    setActiveReportId(null);
    setManagedMediaUrl(null);
    setSelectedFile(null);
    setMediaKind(null);
    setAnalysisError(null);
    if (proceedToUpload) {
      setRoute("analyze");
    }
  };

  const handleCreateCandidate = async (input: {
    fullName: string;
    roleTitle: string;
    email: string;
    notes: string;
  }) => {
    const created = await createCandidate(input);
    setCandidates((prev) => [created, ...prev]);
    return created;
  };

  const handleDeleteCandidate = async (candidateId: string) => {
    await deleteCandidateById(candidateId);
    setCandidates((prev) => prev.filter((c) => c.id !== candidateId));
    if (selectedCandidateId === candidateId) {
      setSelectedCandidateId(null);
    }
  };

  const handleStartAnalysis = async () => {
    if (!selectedCandidate || !selectedFile || !mediaKind || isAnalyzing) return;

    setAnalysisError(null);
    setIsAnalyzing(true);
    setAnalysisStageIndex(0);
    setAnalysisStageLabel("Calcul de l’empreinte SHA-256 et métadonnées…");

    try {
      const mimeType = inferMimeType(selectedFile, mediaKind);
      const [sha256, fallbackDuration] = await Promise.all([
        computeSha256(selectedFile),
        getMediaDuration(selectedFile, mediaKind),
      ]);

      setAnalysisStageIndex(1);
      setAnalysisStageLabel("Analyse acoustique et spectrale du signal…");
      const audioMetrics = await analyzeAudioTrack(selectedFile);

      let videoMetrics = null;
      let extractedFrames: Awaited<
        ReturnType<typeof extractVideoFramesAndMetrics>
      >["frames"] = [];

      if (mediaKind === "video") {
        setAnalysisStageIndex(2);
        setAnalysisStageLabel("Extraction des images clés de la vidéo…");
        try {
          const result = await extractVideoFramesAndMetrics(selectedFile, 8);
          videoMetrics = result.videoMetrics;
          extractedFrames = result.frames;
        } catch {
          videoMetrics = null;
          extractedFrames = [];
        }
      } else {
        setAnalysisStageIndex(2);
      }

      const durationSec =
        audioMetrics?.durationSec ||
        videoMetrics?.durationSec ||
        fallbackDuration ||
        0;

      const useNativeMedia =
        (mediaKind === "video" && selectedFile.size <= MAX_NATIVE_VIDEO_BYTES) ||
        (mediaKind === "audio" && selectedFile.size <= MAX_NATIVE_AUDIO_BYTES);

      if (!useNativeMedia && mediaKind === "audio") {
        throw new Error(
          "Ce fichier audio dépasse 14 Mo. Veuillez importer un extrait plus court (MP3, WAV ou M4A)."
        );
      }

      const analysisMode = useNativeMedia
        ? "native_media"
        : "frames_and_metrics";

      let requestBody: Record<string, unknown>;

      const compactAudioForApi = audioMetrics
        ? {
            sampleRate: audioMetrics.sampleRate,
            channels: audioMetrics.channels,
            silenceRatio: audioMetrics.silenceRatio,
            dynamicRangeDb: audioMetrics.dynamicRangeDb,
            peakLevelDb: audioMetrics.peakLevelDb,
            zeroCrossingRate: audioMetrics.zeroCrossingRate,
            highFreqCutoffRatio: audioMetrics.highFreqCutoffRatio,
            bandEnergies: audioMetrics.bandEnergies,
          }
        : null;

      if (useNativeMedia) {
        setAnalysisStageIndex(3);
        setAnalysisStageLabel(
          "Inspection multimodale des indices de manipulation…"
        );
        const base64Data = await fileToBase64(selectedFile);
        requestBody = {
          analysisMode: "native_media",
          mediaType: mediaKind,
          mimeType,
          base64Data,
          fileName: selectedFile.name,
          fileSizeBytes: selectedFile.size,
          durationSec,
          candidateName: selectedCandidate.fullName,
          roleTitle: selectedCandidate.roleTitle,
          recruiterNotes: recruiterContext,
          audioMetrics: compactAudioForApi,
          videoMetrics,
        };
      } else {
        if (extractedFrames.length === 0) {
          throw new Error(
            "Impossible d’extraire des images de cette vidéo. Essayez un fichier MP4 ou WebM standard."
          );
        }
        setAnalysisStageIndex(3);
        setAnalysisStageLabel(
          "Inspection visuelle des images clés et mesures acoustiques…"
        );
        requestBody = {
          analysisMode: "frames_and_metrics",
          mediaType: "video",
          fileName: selectedFile.name,
          fileSizeBytes: selectedFile.size,
          durationSec,
          candidateName: selectedCandidate.fullName,
          roleTitle: selectedCandidate.roleTitle,
          recruiterNotes: recruiterContext,
          frames: extractedFrames.map((f) => ({
            timestampSec: f.timestampSec,
            mimeType: f.mimeType,
            base64Data: f.base64Data,
          })),
          audioMetrics: compactAudioForApi,
          videoMetrics,
        };
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || "L’analyse a échoué. Veuillez réessayer."
        );
      }

      setAnalysisStageIndex(4);
      setAnalysisStageLabel("Enregistrement du rapport dans le dossier candidat…");

      const previewFrames =
        extractedFrames.length > 0
          ? await createThumbnailFrames(extractedFrames, 360)
          : [];

      const savedReport = await createReport({
        candidate: selectedCandidate,
        fileName: selectedFile.name,
        fileSizeBytes: selectedFile.size,
        mimeType,
        mediaType: mediaKind,
        durationSec,
        sha256,
        recruiterContext,
        analysisMode,
        analysis: data.analysis,
        audioMetrics,
        videoMetrics,
        previewFrames,
      });

      // Sync candidate status with screening verdict
      const nextStatus: CandidateStatus =
        savedReport.analysis.verdict === "authentique_probable"
          ? "verifie"
          : "entretien_direct";

      await updateCandidateStatus(selectedCandidate.id, nextStatus).catch(
        () => undefined
      );
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === selectedCandidate.id
            ? { ...c, status: nextStatus, updatedAt: new Date().toISOString() }
            : c
        )
      );

      const objectUrl = URL.createObjectURL(selectedFile);
      setManagedMediaUrl(objectUrl);
      setReports((prev) => [savedReport, ...prev]);
      setActiveReportId(savedReport.id);
      setRoute("analyze");
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : "Une erreur inattendue est survenue pendant l’analyse."
      );
    } finally {
      setIsAnalyzing(false);
      setAnalysisStageLabel("");
    }
  };

  const handleOpenHistoryReport = (report: StoredMediaReport) => {
    setManagedMediaUrl(null);
    setSelectedCandidateId(report.candidateId || null);
    setActiveReportId(report.id);
    setRoute("analyze");
  };

  const handleDeleteReport = async (id: string) => {
    try {
      await deleteReportById(id);
      setReports((prev) => prev.filter((r) => r.id !== id));
      if (activeReportId === id) {
        setActiveReportId(null);
        setManagedMediaUrl(null);
      }
    } catch {
      setDataError("La suppression du rapport a échoué. Veuillez réessayer.");
    }
  };

  const handleUpdateDecision = (id: string, decision: RecruiterDecision) => {
    const target = reports.find((r) => r.id === id);
    if (!target) return;

    const existingTimer = noteSaveTimersRef.current.get(id);
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      noteSaveTimersRef.current.delete(id);
    }

    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, decision } : r))
    );

    void updateReportDecisionAndNotes(id, decision, target.privateNotes).catch(
      () => undefined
    );

    if (target.candidateId) {
      const statusMap: Record<RecruiterDecision, CandidateStatus> = {
        en_attente: "en_analyse",
        valide: "verifie",
        entretien_direct: "entretien_direct",
        rejete: "non_retenu",
      };
      const newStatus = statusMap[decision];
      void updateCandidateStatus(target.candidateId, newStatus).catch(
        () => undefined
      );
      setCandidates((prev) =>
        prev.map((c) =>
          c.id === target.candidateId ? { ...c, status: newStatus } : c
        )
      );
    }
  };

  const handleUpdateNotes = (id: string, privateNotes: string) => {
    const target = reports.find((r) => r.id === id);
    if (!target) return;

    setReports((prev) =>
      prev.map((r) => (r.id === id ? { ...r, privateNotes } : r))
    );

    const existingTimer = noteSaveTimersRef.current.get(id);
    if (existingTimer) window.clearTimeout(existingTimer);

    const timerId = window.setTimeout(() => {
      void updateReportDecisionAndNotes(
        id,
        target.decision,
        privateNotes
      ).catch(() => undefined);
      noteSaveTimersRef.current.delete(id);
    }, 1000);
    noteSaveTimersRef.current.set(id, timerId);
  };

  const handleAppendFollowUp = (id: string, messages: FollowUpMessage[]) => {
    setReports((prev) =>
      prev.map((r) =>
        r.id === id
          ? { ...r, followUpHistory: [...r.followUpHistory, ...messages] }
          : r
      )
    );
  };

  const handleJumpToStep = (step: 2 | 3 | 5) => {
    if (isAnalyzing) return;
    if (step === 2) {
      setActiveReportId(null);
      setManagedMediaUrl(null);
      setSelectedCandidateId(null);
      setRoute("analyze");
    } else if (step === 3 && selectedCandidate) {
      setActiveReportId(null);
      setManagedMediaUrl(null);
      setRoute("analyze");
    } else if (step === 5 && activeReport) {
      setRoute("analyze");
    }
  };

  // Auth loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-[#475569]">
          <Loader2 className="h-5 w-5 animate-spin text-[#0B1F3A]" />
          <span>Chargement de DeepFake Shield…</span>
        </div>
      </div>
    );
  }

  // Step 1: Recruiter sign-in screen
  if (!user) {
    return <LoginView />;
  }

  const breadcrumbLabel =
    route === "candidates"
      ? "Candidats"
      : route === "history"
      ? "Rapports"
      : route === "guide"
      ? "Guide de vérification"
      : activeReport
      ? `Rapport · ${activeReport.candidateName || activeReport.fileName}`
      : isAnalyzing
      ? "Analyse en cours"
      : selectedCandidate
      ? `Import média · ${selectedCandidate.fullName}`
      : "Sélection du candidat";

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-[#0F172A]">
      <Sidebar
        activeRoute={route}
        onNavigate={(next) => {
          setRoute(next);
        }}
        candidatesCount={candidates.length}
        historyCount={reports.length}
        userEmail={user.email}
        userDisplayName={user.displayName}
        userPhotoUrl={user.photoURL}
        onSignOut={() => void signOutRecruiter()}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E4E7EC] px-4 sm:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
              className="lg:hidden p-1.5 text-[#475569] hover:text-[#0F172A] rounded-md shrink-0 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] whitespace-nowrap shrink-0 hidden sm:inline">
                DeepFake Shield
              </span>
              <span
                className="text-[#CBD5E1] hidden sm:inline"
                aria-hidden="true"
              >
                /
              </span>
              <span className="font-medium text-[#0F172A] truncate">
                {breadcrumbLabel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {(activeReport || selectedCandidate || route !== "analyze") && (
              <button
                type="button"
                onClick={handleStartNewAnalysis}
                className="rounded-lg bg-[#0B1F3A] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#152E52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Nouvelle analyse
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-8 py-7 space-y-6">
          {dataError && (
            <div
              role="alert"
              className="max-w-5xl mx-auto rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]"
            >
              {dataError}
            </div>
          )}

          {route === "analyze" && (
            <div className="max-w-5xl mx-auto">
              <WorkflowStepper
                currentStep={currentStep}
                hasCandidate={Boolean(selectedCandidate)}
                hasReport={Boolean(activeReport)}
                isAnalyzing={isAnalyzing}
                onJumpToStep={handleJumpToStep}
              />
            </div>
          )}

          {route === "analyze" && activeReport ? (
            <AnalysisReportView
              report={activeReport}
              mediaUrl={activeMediaUrl}
              onUpdateDecision={handleUpdateDecision}
              onUpdateNotes={handleUpdateNotes}
              onAppendFollowUp={handleAppendFollowUp}
              onNewAnalysis={handleStartNewAnalysis}
            />
          ) : route === "analyze" && selectedCandidate ? (
            <MediaDropzone
              selectedCandidate={selectedCandidate}
              selectedFile={selectedFile}
              mediaKind={mediaKind}
              recruiterContext={recruiterContext}
              errorMessage={analysisError}
              isAnalyzing={isAnalyzing}
              analysisStageIndex={analysisStageIndex}
              analysisStageLabel={analysisStageLabel}
              onChangeCandidate={() => handleJumpToStep(2)}
              onFileSelected={(file, kind) => {
                setSelectedFile(file);
                setMediaKind(kind);
                setAnalysisError(null);
              }}
              onRecruiterContextChange={setRecruiterContext}
              onStartAnalysis={() => void handleStartAnalysis()}
              onOpenGuide={() => setRoute("guide")}
            />
          ) : route === "analyze" ? (
            <CandidateStepView
              candidates={candidates}
              reports={reports}
              selectedCandidateId={selectedCandidateId}
              loading={dataLoading}
              mode="step"
              onSelectCandidate={handleSelectCandidate}
              onCreateCandidate={handleCreateCandidate}
              onDeleteCandidate={handleDeleteCandidate}
              onOpenReport={handleOpenHistoryReport}
            />
          ) : route === "candidates" ? (
            <CandidateStepView
              candidates={candidates}
              reports={reports}
              selectedCandidateId={selectedCandidateId}
              loading={dataLoading}
              mode="directory"
              onSelectCandidate={handleSelectCandidate}
              onCreateCandidate={handleCreateCandidate}
              onDeleteCandidate={handleDeleteCandidate}
              onOpenReport={handleOpenHistoryReport}
            />
          ) : route === "history" ? (
            <HistoryView
              reports={reports}
              onOpenReport={handleOpenHistoryReport}
              onDeleteReport={(id) => void handleDeleteReport(id)}
              onNewAnalysis={handleStartNewAnalysis}
            />
          ) : (
            <VerificationGuideView onStartAnalysis={handleStartNewAnalysis} />
          )}
        </main>
      </div>
    </div>
  );
}
