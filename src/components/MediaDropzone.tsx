import React, { useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  FileAudio,
  FileVideo,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import {
  MAX_NATIVE_AUDIO_BYTES,
  MAX_NATIVE_VIDEO_BYTES,
  MAX_UPLOAD_BYTES,
  detectMediaKind,
  formatBytes,
} from "../utils/mediaAnalysis";
import type { Candidate, MediaKind } from "../types";

interface MediaDropzoneProps {
  selectedCandidate: Candidate;
  selectedFile: File | null;
  mediaKind: MediaKind | null;
  recruiterContext: string;
  errorMessage: string | null;
  isAnalyzing: boolean;
  analysisStageIndex: number;
  analysisStageLabel: string;
  onChangeCandidate: () => void;
  onFileSelected: (file: File | null, kind: MediaKind | null) => void;
  onRecruiterContextChange: (v: string) => void;
  onStartAnalysis: () => void;
  onOpenGuide: () => void;
}

const ANALYSIS_STAGES = [
  "Calcul de l’empreinte SHA-256 et métadonnées",
  "Analyse acoustique et spectrale du signal",
  "Extraction des images clés de la vidéo",
  "Inspection multimodale des indices de manipulation",
  "Enregistrement du rapport dans le dossier candidat",
];

export function MediaDropzone({
  selectedCandidate,
  selectedFile,
  mediaKind,
  recruiterContext,
  errorMessage,
  isAnalyzing,
  analysisStageIndex,
  analysisStageLabel,
  onChangeCandidate,
  onFileSelected,
  onRecruiterContextChange,
  onStartAnalysis,
  onOpenGuide,
}: MediaDropzoneProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const acceptFile = (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    const kind = detectMediaKind(file);
    if (!kind) {
      setLocalError(
        "Format non reconnu. Veuillez importer une vidéo (MP4, WebM, MOV) ou un audio (MP3, WAV, M4A, OGG)."
      );
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setLocalError(
        `Le fichier dépasse la limite de ${formatBytes(MAX_UPLOAD_BYTES)}. Essayez une version plus courte.`
      );
      return;
    }
    onFileSelected(file, kind);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    acceptFile(e.dataTransfer.files?.[0]);
  };

  const isLargeNativeFallback =
    selectedFile &&
    ((mediaKind === "video" && selectedFile.size > MAX_NATIVE_VIDEO_BYTES) ||
      (mediaKind === "audio" && selectedFile.size > MAX_NATIVE_AUDIO_BYTES));

  const displayedError = localError || errorMessage;

  // Dedicated Step 4 Analysis screen
  if (isAnalyzing && selectedFile) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <div className="bg-white border border-[#E4E7EC] rounded-2xl p-8 sm:p-10 space-y-8">
          <div className="space-y-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF2F6] text-[#0B1F3A]">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
              Analyse en cours…
            </h1>
            <p className="text-sm text-[#475569]">
              {selectedFile.name} ·{" "}
              <span className="font-medium text-[#0B1F3A]">
                {selectedCandidate.fullName}
              </span>
            </p>
          </div>

          <ol className="space-y-3 border-t border-b border-[#E4E7EC] py-6">
            {ANALYSIS_STAGES.map((label, idx) => {
              const isDone = idx < analysisStageIndex;
              const isActive = idx === analysisStageIndex;
              return (
                <li
                  key={label}
                  className="flex items-center gap-3 text-sm"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-mono-data ${
                      isDone
                        ? "bg-[#0B1F3A] text-white"
                        : isActive
                        ? "bg-[#EEF2F6] text-[#0B1F3A] ring-2 ring-[#0B1F3A]/30"
                        : "bg-[#F8FAFC] text-[#94A3B8]"
                    }`}
                  >
                    {isDone ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : isActive ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      idx + 1
                    )}
                  </span>
                  <span
                    className={
                      isActive
                        ? "font-semibold text-[#0F172A]"
                        : isDone
                        ? "text-[#475569]"
                        : "text-[#94A3B8]"
                    }
                  >
                    {isActive && analysisStageLabel ? analysisStageLabel : label}
                  </span>
                </li>
              );
            })}
          </ol>

          <p className="text-center text-xs text-[#64748B]">
            Le rapport détaillé s’ouvrira automatiquement dès la fin de
            l’inspection. Merci de ne pas fermer cet onglet.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Selected candidate summary strip */}
      <div className="bg-white border border-[#E4E7EC] rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B1F3A] text-white text-xs font-semibold">
            {selectedCandidate.fullName
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() || "")
              .join("")}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#0F172A] truncate">
              {selectedCandidate.fullName}
            </p>
            <p className="text-xs text-[#64748B] truncate">
              {selectedCandidate.roleTitle}
              {selectedCandidate.email ? ` · ${selectedCandidate.email}` : ""}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onChangeCandidate}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0B1F3A] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Changer de candidat</span>
        </button>
      </div>

      {/* Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div className="space-y-1.5 max-w-2xl">
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]"
            style={{ textWrap: "balance" }}
          >
            Importez la vidéo ou l’audio reçu
          </h1>
          <p className="text-[15px] text-[#475569]">
            Déposez le fichier envoyé par{" "}
            <strong className="font-semibold text-[#0F172A]">
              {selectedCandidate.fullName}
            </strong>{" "}
            pour lancer la recherche d’indices de manipulation par IA.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenGuide}
          className="text-sm font-medium text-[#0B1F3A] hover:underline whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
        >
          Guide de vérification
        </button>
      </div>

      {/* Two-column upload + context */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => {
              if (!selectedFile) inputRef.current?.click();
            }}
            className={`flex-1 min-h-[290px] rounded-xl bg-white border border-dashed transition-colors p-8 flex flex-col items-center justify-center text-center ${
              isDragging
                ? "border-[#0B1F3A] bg-[#EEF2F6]"
                : selectedFile
                ? "border-[#CBD5E1] cursor-default"
                : "border-[#CBD5E1] hover:border-[#0B1F3A] cursor-pointer"
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="video/*,audio/*,.mp4,.webm,.mov,.m4v,.mp3,.wav,.m4a,.aac,.ogg,.flac"
              onChange={(e) => {
                acceptFile(e.target.files?.[0]);
                e.target.value = "";
              }}
              className="hidden"
            />

            {!selectedFile ? (
              <div className="space-y-4 max-w-sm">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF2F6] text-[#0B1F3A]">
                  <Upload className="h-5 w-5" />
                </div>
                <div className="space-y-1.5">
                  <p className="text-base font-semibold text-[#0F172A]">
                    Glissez-déposez le média ici
                  </p>
                  <p className="text-sm text-[#64748B]">
                    ou cliquez pour parcourir vos fichiers
                  </p>
                </div>
                <p className="text-xs text-[#64748B] pt-2">
                  MP4 · WebM · MOV · MP3 · WAV · M4A · OGG
                </p>
                <p className="text-xs text-[#64748B]">
                  Analyse intégrale directe jusqu’à 12 Mo (vidéo) et 14 Mo (audio)
                </p>
              </div>
            ) : (
              <div className="w-full max-w-md space-y-5">
                <div className="flex items-start gap-4 text-left">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EEF2F6] text-[#0B1F3A]">
                    {mediaKind === "video" ? (
                      <FileVideo className="h-5 w-5" />
                    ) : (
                      <FileAudio className="h-5 w-5" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#0F172A] truncate">
                      {selectedFile.name}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                      <span>{mediaKind === "video" ? "Vidéo" : "Audio"}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-data">
                        {formatBytes(selectedFile.size)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onFileSelected(null, null);
                      setLocalError(null);
                    }}
                    aria-label="Retirer le fichier"
                    className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {isLargeNativeFallback && mediaKind === "video" && (
                  <p className="text-xs text-left text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3.5 py-2.5 leading-relaxed">
                    Vidéo volumineuse : la plateforme extraira 8 images clés
                    haute résolution et les mesures acoustiques locales pour
                    l’analyse.
                  </p>
                )}

                {isLargeNativeFallback && mediaKind === "audio" && (
                  <p className="text-xs text-left text-[#92400E] bg-[#FFFBEB] border border-[#FDE68A] rounded-lg px-3.5 py-2.5 leading-relaxed">
                    Audio supérieur à 14 Mo : importez un extrait de 2 à 5
                    minutes pour une écoute intégrale complète.
                  </p>
                )}

                <div className="pt-3 border-t border-[#E4E7EC] flex items-center justify-between text-xs">
                  <span className="text-[#64748B]">Prêt pour l’analyse</span>
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="font-medium text-[#0B1F3A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Remplacer le fichier
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col justify-between bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-5">
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Contexte de vérification
            </h2>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Ces précisions aident à contextualiser le rapport (par exemple :
              présentation vidéo asynchrone, doute ressenti sur la voix ou
              éclairage inhabituel).
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="recruiter-context"
                className="block text-xs font-medium text-[#334155]"
              >
                Notes pour l’analyse (optionnel)
              </label>
              <textarea
                id="recruiter-context"
                rows={4}
                maxLength={800}
                value={recruiterContext}
                onChange={(e) => onRecruiterContextChange(e.target.value)}
                placeholder="Ex. Enregistrement vocal reçu par email suite au premier échange…"
                className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            {displayedError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] leading-relaxed"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{displayedError}</span>
              </div>
            )}

            <button
              type="button"
              disabled={!selectedFile}
              onClick={onStartAnalysis}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#152E52] disabled:bg-[#CBD5E1] disabled:text-[#64748B] disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Lancer l’analyse</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
