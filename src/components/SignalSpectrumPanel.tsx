import type { ClientAudioMetrics, ClientVideoMetrics } from "../types";

interface SignalSpectrumPanelProps {
  audioMetrics: ClientAudioMetrics | null;
  videoMetrics: ClientVideoMetrics | null;
  sha256: string;
}

export function SignalSpectrumPanel({
  audioMetrics,
  videoMetrics,
  sha256,
}: SignalSpectrumPanelProps) {
  const bands = audioMetrics
    ? [
        {
          label: "Basses",
          range: "0 – 400 Hz",
          value: audioMetrics.bandEnergies.low,
        },
        {
          label: "Médiums",
          range: "0,4 – 2,5 kHz",
          value: audioMetrics.bandEnergies.mid,
        },
        {
          label: "Aigus",
          range: "2,5 – 6 kHz",
          value: audioMetrics.bandEnergies.high,
        },
        {
          label: "Très hautes",
          range: "> 6 kHz",
          value: audioMetrics.bandEnergies.ultraHigh,
        },
      ]
    : [];

  return (
    <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-6 print-break-inside-avoid">
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Mesures techniques du fichier
        </h2>
        <span className="text-xs text-[#64748B]">
          Calculées localement dans le navigateur
        </span>
      </div>

      {audioMetrics ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Spectral distribution bars */}
          <div className="lg:col-span-6 space-y-3">
            <p className="text-xs font-medium text-[#334155]">
              Répartition spectrale de l’énergie vocale
            </p>
            <div className="space-y-2.5">
              {bands.map((band) => (
                <div key={band.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#334155]">
                      {band.label}{" "}
                      <span className="text-[#64748B] font-mono-data">
                        ({band.range})
                      </span>
                    </span>
                    <span className="font-mono-data font-medium text-[#0F172A]">
                      {band.value.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-sm bg-[#F1F5F9] overflow-hidden">
                    <div
                      className="h-full rounded-sm bg-[#1E3A5F]"
                      style={{ width: `${Math.min(100, Math.max(0, band.value))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-xs text-[#64748B] leading-relaxed pt-1">
              Une absence totale d’énergie au-dessus de 6 kHz peut indiquer une
              compression téléphonique forte ou certains synthétiseurs vocaux.
            </p>
          </div>

          {/* Acoustic numeric grid */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-x-6 gap-y-4">
            <div className="pb-3 border-b border-[#E5E7EB]">
              <p className="text-xs text-[#64748B]">Échantillonnage</p>
              <p className="mt-1 font-mono-data text-sm font-semibold text-[#0F172A]">
                {(audioMetrics.sampleRate / 1000).toFixed(1)} kHz
              </p>
            </div>
            <div className="pb-3 border-b border-[#E5E7EB]">
              <p className="text-xs text-[#64748B]">Canaux audio</p>
              <p className="mt-1 font-mono-data text-sm font-semibold text-[#0F172A]">
                {audioMetrics.channels === 1
                  ? "Mono (1)"
                  : `${audioMetrics.channels} canaux`}
              </p>
            </div>
            <div className="pb-3 border-b border-[#E5E7EB]">
              <p className="text-xs text-[#64748B]">Facteur de crête</p>
              <p className="mt-1 font-mono-data text-sm font-semibold text-[#0F172A]">
                {audioMetrics.dynamicRangeDb.toFixed(1)} dB
              </p>
            </div>
            <div className="pb-3 border-b border-[#E5E7EB]">
              <p className="text-xs text-[#64748B]">Taux de silence</p>
              <p className="mt-1 font-mono-data text-sm font-semibold text-[#0F172A]">
                {(audioMetrics.silenceRatio * 100).toFixed(1)}%
              </p>
            </div>
            <div className="pb-3 border-b border-[#E5E7EB]">
              <p className="text-xs text-[#64748B]">Niveau crête</p>
              <p className="mt-1 font-mono-data text-sm font-semibold text-[#0F172A]">
                {audioMetrics.peakLevelDb.toFixed(1)} dBFS
              </p>
            </div>
            <div className="pb-3 border-b border-[#E5E7EB]">
              <p className="text-xs text-[#64748B]">Passage par zéro</p>
              <p className="mt-1 font-mono-data text-sm font-semibold text-[#0F172A]">
                {audioMetrics.zeroCrossingRate.toFixed(3)}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[#64748B]">
          Le décodage spectral audio local n’est pas disponible pour ce codec ou
          cette taille de fichier.
        </p>
      )}

      {/* Video specs + cryptographic hash */}
      <div className="pt-4 border-t border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#475569]">
          {videoMetrics && videoMetrics.width > 0 && (
            <>
              <span>
                Résolution :{" "}
                <strong className="font-mono-data font-medium text-[#0F172A]">
                  {videoMetrics.width}×{videoMetrics.height}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Format :{" "}
                <strong className="font-mono-data font-medium text-[#0F172A]">
                  {videoMetrics.aspectRatio}
                </strong>
              </span>
            </>
          )}
        </div>
        <div className="text-[#64748B] truncate max-w-full sm:max-w-md" title={sha256}>
          SHA-256 :{" "}
          <span className="font-mono-data text-[#334155]">
            {sha256 ? `${sha256.slice(0, 16)}…${sha256.slice(-8)}` : "—"}
          </span>
        </div>
      </div>
    </div>
  );
}
