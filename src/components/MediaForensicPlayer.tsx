import { useEffect, useRef, useState } from "react";
import { Pause, Play, Maximize2, X, Volume2 } from "lucide-react";
import {
  SEVERITY_META,
  type ForensicSignal,
  type MediaKind,
} from "../types";
import { formatTimestamp } from "../utils/mediaAnalysis";

interface MediaForensicPlayerProps {
  mediaUrl: string | null;
  mediaType: MediaKind;
  fileName: string;
  durationSec: number;
  waveformPeaks: number[];
  signals: ForensicSignal[];
  previewFrames: Array<{ timestampSec: number; dataUrl: string }>;
  seekRequest: { timestamp: number; seq: number } | null;
  onSelectSignal?: (signal: ForensicSignal) => void;
}

export function MediaForensicPlayer({
  mediaUrl,
  mediaType,
  fileName,
  durationSec,
  waveformPeaks,
  signals,
  previewFrames,
  seekRequest,
  onSelectSignal,
}: MediaForensicPlayerProps) {
  const mediaRef = useRef<HTMLVideoElement | HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [actualDuration, setActualDuration] = useState(durationSec || 0);
  const [zoomedFrame, setZoomedFrame] = useState<{
    timestampSec: number;
    dataUrl: string;
  } | null>(null);

  const effectiveDuration = Math.max(actualDuration, durationSec, 1);

  useEffect(() => {
    setActualDuration(durationSec || 0);
    setCurrentTime(0);
    setIsPlaying(false);
  }, [mediaUrl, durationSec]);

  useEffect(() => {
    if (!seekRequest || !mediaRef.current) return;
    const target = Math.max(0, Math.min(seekRequest.timestamp, effectiveDuration));
    mediaRef.current.currentTime = target;
    setCurrentTime(target);
  }, [seekRequest, effectiveDuration]);

  const togglePlay = () => {
    const el = mediaRef.current;
    if (!el || !mediaUrl) return;
    if (el.paused) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  };

  const handleSeek = (targetSec: number) => {
    const clamped = Math.max(0, Math.min(targetSec, effectiveDuration));
    setCurrentTime(clamped);
    if (mediaRef.current) {
      mediaRef.current.currentTime = clamped;
    }
  };

  const peaks =
    waveformPeaks && waveformPeaks.length > 0
      ? waveformPeaks
      : [];

  const progressRatio = Math.min(1, Math.max(0, currentTime / effectiveDuration));

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
      {/* Media viewport */}
      {mediaUrl ? (
        mediaType === "video" ? (
          <div className="bg-[#0F172A] flex items-center justify-center">
            <video
              ref={(el) => {
                mediaRef.current = el;
              }}
              src={mediaUrl}
              playsInline
              controls
              onLoadedMetadata={(e) => {
                const d = (e.currentTarget as HTMLVideoElement).duration;
                if (Number.isFinite(d) && d > 0) setActualDuration(d);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className="w-full max-h-[380px] object-contain"
            />
          </div>
        ) : (
          <div className="px-6 py-5 bg-[#F8FAFC] border-b border-[#E5E7EB] flex items-center gap-4">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Mettre en pause" : "Lire l’audio"}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1E3A5F] text-white hover:bg-[#162C49] transition-colors cursor-pointer"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4 ml-0.5" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#0F172A] truncate">
                  {fileName}
                </p>
                <span className="font-mono-data text-xs text-[#475569] shrink-0">
                  {formatTimestamp(currentTime)} / {formatTimestamp(effectiveDuration)}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[#64748B] flex items-center gap-1.5">
                <Volume2 className="h-3.5 w-3.5" />
                <span>Cliquez sur la forme d’onde ou un indice pour cibler un passage</span>
              </p>
            </div>
            <audio
              ref={(el) => {
                mediaRef.current = el;
              }}
              src={mediaUrl}
              onLoadedMetadata={(e) => {
                const d = (e.currentTarget as HTMLAudioElement).duration;
                if (Number.isFinite(d) && d > 0) setActualDuration(d);
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onEnded={() => setIsPlaying(false)}
              className="hidden"
            />
          </div>
        )
      ) : (
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E5E7EB] flex items-center justify-between gap-3">
          <p className="text-xs text-[#475569]">
            Rapport archivé : le fichier source n’est pas conservé dans le
            navigateur. Les horodatages et images clés restent consultables.
          </p>
          <span className="font-mono-data text-xs text-[#64748B] shrink-0">
            {formatTimestamp(effectiveDuration)}
          </span>
        </div>
      )}

      {/* Interactive waveform & forensic timeline */}
      <div className="px-6 py-4 space-y-3">
        <div className="flex items-center justify-between text-xs text-[#64748B]">
          <span className="font-medium text-[#334155]">
            Frise chronologique des indices
          </span>
          <span className="font-mono-data">
            {formatTimestamp(currentTime)} / {formatTimestamp(effectiveDuration)}
          </span>
        </div>

        <div
          role="slider"
          aria-label="Position de lecture sur la frise chronologique"
          aria-valuemin={0}
          aria-valuemax={Math.round(effectiveDuration)}
          aria-valuenow={Math.round(currentTime)}
          tabIndex={0}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(
              0,
              Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))
            );
            handleSeek(ratio * effectiveDuration);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") handleSeek(currentTime + 2);
            if (e.key === "ArrowLeft") handleSeek(currentTime - 2);
          }}
          className="relative h-16 w-full rounded-lg bg-[#F8FAFC] border border-[#E5E7EB] overflow-hidden cursor-pointer select-none"
        >
          {/* Flagged signal time segments */}
          {signals.map((sig) => {
            if (sig.severity === "normal") return null;
            const leftPct = Math.max(
              0,
              Math.min(100, (sig.timestampStart / effectiveDuration) * 100)
            );
            const rawWidth =
              ((Math.max(sig.timestampEnd, sig.timestampStart + 1) -
                sig.timestampStart) /
                effectiveDuration) *
              100;
            const widthPct = Math.max(2, Math.min(100 - leftPct, rawWidth));
            const bg =
              sig.severity === "alerte"
                ? "rgba(220, 38, 38, 0.16)"
                : "rgba(217, 119, 6, 0.16)";
            const border =
              sig.severity === "alerte" ? "#DC2626" : "#D97706";
            return (
              <button
                key={sig.id}
                type="button"
                title={`${sig.title} (${formatTimestamp(sig.timestampStart)})`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleSeek(sig.timestampStart);
                  onSelectSignal?.(sig);
                }}
                style={{
                  left: `${leftPct}%`,
                  width: `${widthPct}%`,
                  backgroundColor: bg,
                  borderTop: `2px solid ${border}`,
                }}
                className="absolute inset-y-0 cursor-pointer hover:opacity-90 transition-opacity"
                aria-label={`Aller à ${sig.title} à ${formatTimestamp(sig.timestampStart)}`}
              />
            );
          })}

          {/* Waveform bars (real decoded peaks if available) */}
          {peaks.length > 0 ? (
            <div className="absolute inset-0 flex items-center gap-[2px] px-2 pointer-events-none">
              {peaks.map((peak, idx) => {
                const barRatio = idx / peaks.length;
                const played = barRatio <= progressRatio;
                const heightPct = Math.max(10, Math.round(peak * 82));
                return (
                  <div
                    key={idx}
                    style={{ height: `${heightPct}%` }}
                    className={`flex-1 rounded-sm transition-colors ${
                      played ? "bg-[#1E3A5F]" : "bg-[#CBD5E1]"
                    }`}
                  />
                );
              })}
            </div>
          ) : (
            <div className="absolute inset-0 flex items-center px-3 pointer-events-none">
              <div className="h-0.5 w-full bg-[#CBD5E1] relative">
                <div
                  className="h-full bg-[#1E3A5F]"
                  style={{ width: `${progressRatio * 100}%` }}
                />
              </div>
            </div>
          )}

          {/* Playhead line */}
          <div
            style={{ left: `${progressRatio * 100}%` }}
            className="absolute inset-y-0 w-[2px] bg-[#0F172A] pointer-events-none"
          />
        </div>

        {/* Compact legend with unboxed text */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
          <span>
            <span className="inline-block w-2.5 h-1.5 rounded-sm bg-[#DC2626] mr-1.5 align-middle" />
            Alerte
          </span>
          <span>
            <span className="inline-block w-2.5 h-1.5 rounded-sm bg-[#D97706] mr-1.5 align-middle" />
            Vigilance
          </span>
          <span className="ml-auto font-mono-data">
            {signals.filter((s) => s.severity !== "normal").length} zone(s) à
            contrôler
          </span>
        </div>

        {/* Video keyframe contact sheet */}
        {mediaType === "video" && previewFrames.length > 0 && (
          <div className="pt-4 border-t border-[#E5E7EB] space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[#334155]">
                Planche d’images clés extraites
              </span>
              <span className="text-[#64748B]">
                Cliquez pour inspecter les détails en grand format
              </span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {previewFrames.map((frame, i) => {
                const matchingSignal = signals.find(
                  (s) =>
                    s.severity !== "normal" &&
                    frame.timestampSec >= s.timestampStart - 2 &&
                    frame.timestampSec <= s.timestampEnd + 2
                );
                return (
                  <button
                    key={`${frame.timestampSec}-${i}`}
                    type="button"
                    onClick={() => {
                      handleSeek(frame.timestampSec);
                      setZoomedFrame(frame);
                    }}
                    className={`group relative rounded-lg overflow-hidden border text-left cursor-pointer ${
                      matchingSignal
                        ? SEVERITY_META[matchingSignal.severity].borderClass
                        : "border-[#E5E7EB]"
                    }`}
                  >
                    <img
                      src={frame.dataUrl}
                      alt={`Image clé à ${formatTimestamp(frame.timestampSec)}`}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-video object-cover bg-[#0F172A]"
                    />
                    <div className="flex items-center justify-between px-2 py-1 bg-white text-[11px] font-mono-data text-[#334155]">
                      <span>{formatTimestamp(frame.timestampSec)}</span>
                      <Maximize2 className="h-3 w-3 text-[#94A3B8] group-hover:text-[#1E3A5F]" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox for detailed frame inspection */}
      {zoomedFrame && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/80 flex items-center justify-center p-4 no-print"
          onClick={() => setZoomedFrame(null)}
        >
          <div
            className="bg-white rounded-xl max-w-4xl w-full overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E7EB]">
              <div className="text-sm font-medium text-[#0F172A]">
                Inspection d’image à{" "}
                <span className="font-mono-data">
                  {formatTimestamp(zoomedFrame.timestampSec)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setZoomedFrame(null)}
                aria-label="Fermer l’aperçu"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="bg-[#0F172A] flex items-center justify-center p-2">
              <img
                src={zoomedFrame.dataUrl}
                alt={`Agrandissement à ${formatTimestamp(zoomedFrame.timestampSec)}`}
                referrerPolicy="no-referrer"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
            <div className="px-5 py-3 bg-[#F8FAFC] text-xs text-[#475569] flex flex-wrap gap-x-3 gap-y-1">
              <span>Points à vérifier :</span>
              <span>Contours des joues et oreilles</span>
              <span aria-hidden="true">·</span>
              <span>Reflets dans les lunettes ou pupilles</span>
              <span aria-hidden="true">·</span>
              <span>Dents et bordures des lèvres</span>
              <span aria-hidden="true">·</span>
              <span>Déformation de l’arrière-plan</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
