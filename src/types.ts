export type MediaKind = "video" | "audio";

export type AnalysisVerdict =
  | "authentique_probable"
  | "verification_recommandee"
  | "indices_manipulation";

export type RiskLevel = "faible" | "modere" | "eleve";

export type SignalSeverity = "normal" | "vigilance" | "alerte";

export type SignalCategory =
  | "synchronisation_labiale"
  | "clignements_regard"
  | "contours_visage"
  | "eclairage_reflets"
  | "arriere_plan"
  | "prosodie_cadence"
  | "synthese_vocale"
  | "bruit_fond"
  | "montage_coupure"
  | "artefacts_frequence"
  | "coherence_discours";

export type RecruiterDecision =
  | "en_attente"
  | "valide"
  | "entretien_direct"
  | "rejete";

export type CandidateStatus =
  | "nouveau"
  | "en_analyse"
  | "verifie"
  | "entretien_direct"
  | "non_retenu";

export interface Candidate {
  id: string;
  ownerId: string;
  fullName: string;
  roleTitle: string;
  email: string;
  status: CandidateStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ForensicSignal {
  id: string;
  category: SignalCategory;
  title: string;
  severity: SignalSeverity;
  timestampStart: number;
  timestampEnd: number;
  description: string;
  evidenceDetail: string;
  verificationAdvice: string;
}

export interface TechnicalCheck {
  label: string;
  status: SignalSeverity;
  detail: string;
}

export interface AnalysisPayload {
  verdict: AnalysisVerdict;
  riskLevel: RiskLevel;
  confidenceScore: number;
  executiveSummary: string;
  signals: ForensicSignal[];
  technicalChecks: TechnicalCheck[];
  transcriptExcerpt: string;
  interviewQuestions: string[];
  limitations: string;
}

export interface BandEnergies {
  low: number; // 0 - 400 Hz
  mid: number; // 400 - 2500 Hz
  high: number; // 2500 - 6000 Hz
  ultraHigh: number; // > 6000 Hz
}

export interface ClientAudioMetrics {
  sampleRate: number;
  channels: number;
  durationSec: number;
  silenceRatio: number;
  dynamicRangeDb: number;
  peakLevelDb: number;
  rmsLevelDb: number;
  zeroCrossingRate: number;
  highFreqCutoffRatio: number;
  bandEnergies: BandEnergies;
  waveformPeaks: number[]; // 160 normalized buckets [0..1]
}

export interface ClientVideoMetrics {
  width: number;
  height: number;
  aspectRatio: string;
  durationSec: number;
}

export interface ExtractedFrame {
  timestampSec: number;
  mimeType: string;
  dataUrl: string;
  base64Data: string;
}

export interface FollowUpMessage {
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface StoredMediaReport {
  id: string;
  ownerId?: string;
  candidateId: string;
  createdAt: string;
  updatedAt?: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  mediaType: MediaKind;
  durationSec: number;
  sha256: string;
  candidateName: string;
  roleTitle: string;
  recruiterContext: string;
  analysisMode: "native_media" | "frames_and_metrics";
  analysis: AnalysisPayload;
  audioMetrics: ClientAudioMetrics | null;
  videoMetrics: ClientVideoMetrics | null;
  /** Session-only thumbnails (never stored in Firestore to respect 1MB cap) */
  previewFrames: Array<{ timestampSec: number; dataUrl: string }>;
  decision: RecruiterDecision;
  privateNotes: string;
  followUpHistory: FollowUpMessage[];
}

export const VERDICT_META: Record<
  AnalysisVerdict,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    description: string;
  }
> = {
  authentique_probable: {
    label: "Authentique probable",
    shortLabel: "Faible vigilance",
    textClass: "text-[#15803D]",
    bgClass: "bg-[#F0FDF4]",
    borderClass: "border-[#BBF7D0]",
    description:
      "Aucun indice majeur de synthèse ou de manipulation détecté dans l'extrait analysé.",
  },
  verification_recommandee: {
    label: "Vérification recommandée",
    shortLabel: "Vigilance modérée",
    textClass: "text-[#B45309]",
    bgClass: "bg-[#FFFBEB]",
    borderClass: "border-[#FDE68A]",
    description:
      "Certaines anomalies techniques ou comportements méritent un contrôle lors d'un échange en direct.",
  },
  indices_manipulation: {
    label: "Indices de manipulation",
    shortLabel: "Vigilance élevée",
    textClass: "text-[#B91C1C]",
    bgClass: "bg-[#FEF2F2]",
    borderClass: "border-[#FECACA]",
    description:
      "Plusieurs indices compatibles avec une altération, une synthèse vocale ou un montage ont été relevés.",
  },
};

export const SEVERITY_META: Record<
  SignalSeverity,
  {
    label: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    markerColor: string;
  }
> = {
  normal: {
    label: "Normal",
    textClass: "text-[#15803D]",
    bgClass: "bg-[#F0FDF4]",
    borderClass: "border-[#BBF7D0]",
    markerColor: "#16A34A",
  },
  vigilance: {
    label: "Vigilance",
    textClass: "text-[#B45309]",
    bgClass: "bg-[#FFFBEB]",
    borderClass: "border-[#FDE68A]",
    markerColor: "#D97706",
  },
  alerte: {
    label: "Alerte",
    textClass: "text-[#B91C1C]",
    bgClass: "bg-[#FEF2F2]",
    borderClass: "border-[#FECACA]",
    markerColor: "#DC2626",
  },
};

export const CATEGORY_LABELS: Record<SignalCategory, string> = {
  synchronisation_labiale: "Synchronisation labiale",
  clignements_regard: "Clignements & regard",
  contours_visage: "Contours & visage",
  eclairage_reflets: "Éclairage & reflets",
  arriere_plan: "Arrière-plan",
  prosodie_cadence: "Prosodie & cadence",
  synthese_vocale: "Timbre & synthèse vocale",
  bruit_fond: "Bruit de fond",
  montage_coupure: "Coupures & montage",
  artefacts_frequence: "Artefacts fréquentiels",
  coherence_discours: "Cohérence du discours",
};

export const DECISION_LABELS: Record<RecruiterDecision, string> = {
  en_attente: "À statuer",
  valide: "Validé pour la suite",
  entretien_direct: "Entretien en direct requis",
  rejete: "Non retenu",
};

export const CANDIDATE_STATUS_META: Record<
  CandidateStatus,
  { label: string; textClass: string }
> = {
  nouveau: { label: "Nouveau", textClass: "text-[#475569]" },
  en_analyse: { label: "En cours d’analyse", textClass: "text-[#1E3A5F]" },
  verifie: { label: "Vérifié", textClass: "text-[#15803D]" },
  entretien_direct: { label: "Entretien direct", textClass: "text-[#B45309]" },
  non_retenu: { label: "Non retenu", textClass: "text-[#B91C1C]" },
};
