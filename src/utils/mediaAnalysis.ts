import type {
  ClientAudioMetrics,
  ClientVideoMetrics,
  ExtractedFrame,
  MediaKind,
} from "../types";

export const MAX_NATIVE_VIDEO_BYTES = 12 * 1024 * 1024; // 12 MB
export const MAX_NATIVE_AUDIO_BYTES = 14 * 1024 * 1024; // 14 MB
export const MAX_UPLOAD_BYTES = 120 * 1024 * 1024; // 120 MB (extracted keyframes for large videos)

export function detectMediaKind(file: File): MediaKind | null {
  const type = (file.type || "").toLowerCase();
  const name = file.name.toLowerCase();

  if (
    type.startsWith("video/") ||
    /\.(mp4|webm|mov|m4v|mpeg|mpg)$/.test(name)
  ) {
    return "video";
  }

  if (
    type.startsWith("audio/") ||
    /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/.test(name)
  ) {
    return "audio";
  }

  return null;
}

export function inferMimeType(file: File, kind: MediaKind): string {
  if (file.type && file.type.includes("/")) {
    return file.type.split(";")[0].trim().toLowerCase();
  }
  const ext = file.name.split(".").pop()?.toLowerCase() || "";
  const map: Record<string, string> = {
    mp4: kind === "video" ? "video/mp4" : "audio/mp4",
    m4v: "video/mp4",
    webm: kind === "video" ? "video/webm" : "audio/webm",
    mov: "video/quicktime",
    mpeg: "video/mpeg",
    mpg: "video/mpeg",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    m4a: "audio/mp4",
    aac: "audio/aac",
    ogg: "audio/ogg",
    flac: "audio/flac",
  };
  return map[ext] || (kind === "video" ? "video/mp4" : "audio/mpeg");
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 o";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
}

export function formatTimestamp(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const rounded = Math.floor(seconds);
  const h = Math.floor(rounded / 3600);
  const m = Math.floor((rounded % 3600) / 60);
  const s = rounded % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatDateFr(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

export async function computeSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest("SHA-256", buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Impossible de lire le fichier."));
    reader.readAsDataURL(file);
  });
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * In-place radix-2 Cooley-Tukey FFT on real+imag Float32Arrays of power-of-2 length.
 */
function fftRadix2(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  let j = 0;
  for (let i = 0; i < n; i++) {
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
    let m = n >> 1;
    while (m >= 1 && j >= m) {
      j -= m;
      m >>= 1;
    }
    j += m;
  }

  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = (-2 * Math.PI) / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0; k < half; k++) {
        const angle = step * k;
        const wr = Math.cos(angle);
        const wi = Math.sin(angle);
        const idx1 = i + k;
        const idx2 = idx1 + half;
        const tr = wr * re[idx2] - wi * im[idx2];
        const ti = wr * im[idx2] + wi * re[idx2];
        re[idx2] = re[idx1] - tr;
        im[idx2] = im[idx1] - ti;
        re[idx1] += tr;
        im[idx1] += ti;
      }
    }
  }
}

export async function analyzeAudioTrack(
  file: File
): Promise<ClientAudioMetrics | null> {
  // Guard very huge files from exhausting browser RAM
  if (file.size > 60 * 1024 * 1024) {
    return null;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  let ctx: AudioContext | null = null;
  try {
    const buffer = await file.arrayBuffer();
    ctx = new AudioCtx();
    const audioBuffer = await ctx.decodeAudioData(buffer.slice(0));
    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;
    if (totalSamples === 0) return null;

    const sampleRate = audioBuffer.sampleRate;
    const channels = audioBuffer.numberOfChannels;
    const durationSec = audioBuffer.duration;

    // 1. Waveform peaks (160 buckets)
    const buckets = 160;
    const bucketSize = Math.max(1, Math.floor(totalSamples / buckets));
    const waveformPeaks: number[] = [];
    let maxPeak = 0;

    for (let b = 0; b < buckets; b++) {
      const start = b * bucketSize;
      const end = Math.min(totalSamples, start + bucketSize);
      let peak = 0;
      const stride = Math.max(1, Math.floor((end - start) / 400));
      for (let i = start; i < end; i += stride) {
        const abs = Math.abs(channelData[i]);
        if (abs > peak) peak = abs;
      }
      if (peak > maxPeak) maxPeak = peak;
      waveformPeaks.push(peak);
    }

    const normPeaks =
      maxPeak > 0
        ? waveformPeaks.map((p) => Number((p / maxPeak).toFixed(3)))
        : waveformPeaks;

    // 2. Global RMS, peak, silence ratio, zero-crossing rate
    const frameSize = 1024;
    const step = Math.max(frameSize, Math.floor(totalSamples / 200));
    let sumSq = 0;
    let totalSampleCount = 0;
    let silentFrames = 0;
    let frameCount = 0;
    let zeroCrossings = 0;
    let prevSample = 0;

    for (let offset = 0; offset + frameSize <= totalSamples; offset += step) {
      let frameSumSq = 0;
      for (let i = 0; i < frameSize; i++) {
        const s = channelData[offset + i];
        frameSumSq += s * s;
        if (i > 0 && ((s >= 0 && prevSample < 0) || (s < 0 && prevSample >= 0))) {
          zeroCrossings++;
        }
        prevSample = s;
      }
      const frameRms = Math.sqrt(frameSumSq / frameSize);
      if (frameRms < 0.012) silentFrames++;
      sumSq += frameSumSq;
      totalSampleCount += frameSize;
      frameCount++;
    }

    const rms =
      totalSampleCount > 0 ? Math.sqrt(sumSq / totalSampleCount) : 0.0001;
    const safePeak = Math.max(maxPeak, 0.0001);
    const safeRms = Math.max(rms, 0.0001);

    const peakLevelDb = 20 * Math.log10(safePeak);
    const rmsLevelDb = 20 * Math.log10(safeRms);
    const dynamicRangeDb = Math.max(0, peakLevelDb - rmsLevelDb);
    const silenceRatio = frameCount > 0 ? silentFrames / frameCount : 0;
    const zeroCrossingRate =
      totalSampleCount > 0 ? zeroCrossings / totalSampleCount : 0;

    // 3. Averaged FFT spectral band energy distribution
    const fftSize = 1024;
    const windowFn = new Float32Array(fftSize);
    for (let i = 0; i < fftSize; i++) {
      windowFn[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
    }

    const numFftWindows = Math.min(28, Math.max(1, Math.floor(totalSamples / fftSize)));
    const fftStride = Math.max(fftSize, Math.floor((totalSamples - fftSize) / Math.max(1, numFftWindows - 1)));
    let lowEnergy = 0;
    let midEnergy = 0;
    let highEnergy = 0;
    let ultraHighEnergy = 0;
    let windowsUsed = 0;

    const re = new Float32Array(fftSize);
    const im = new Float32Array(fftSize);
    const freqPerBin = sampleRate / fftSize;

    for (let w = 0; w < numFftWindows; w++) {
      const start = Math.min(totalSamples - fftSize, w * fftStride);
      let winRmsSq = 0;
      for (let i = 0; i < fftSize; i++) {
        const s = channelData[start + i];
        winRmsSq += s * s;
        re[i] = s * windowFn[i];
        im[i] = 0;
      }
      // Skip completely silent windows so spectrum reflects speech content
      if (Math.sqrt(winRmsSq / fftSize) < 0.008) continue;

      fftRadix2(re, im);

      for (let bin = 1; bin < fftSize / 2; bin++) {
        const freq = bin * freqPerBin;
        const magSq = re[bin] * re[bin] + im[bin] * im[bin];
        if (freq < 400) lowEnergy += magSq;
        else if (freq < 2500) midEnergy += magSq;
        else if (freq < 6000) highEnergy += magSq;
        else ultraHighEnergy += magSq;
      }
      windowsUsed++;
    }

    const totalEnergy =
      lowEnergy + midEnergy + highEnergy + ultraHighEnergy || 1;
    const bandEnergies =
      windowsUsed > 0
        ? {
            low: Number(((lowEnergy / totalEnergy) * 100).toFixed(1)),
            mid: Number(((midEnergy / totalEnergy) * 100).toFixed(1)),
            high: Number(((highEnergy / totalEnergy) * 100).toFixed(1)),
            ultraHigh: Number(((ultraHighEnergy / totalEnergy) * 100).toFixed(1)),
          }
        : { low: 0, mid: 0, high: 0, ultraHigh: 0 };

    const highFreqCutoffRatio =
      windowsUsed > 0 ? ultraHighEnergy / totalEnergy : 0;

    return {
      sampleRate,
      channels,
      durationSec,
      silenceRatio,
      dynamicRangeDb,
      peakLevelDb,
      rmsLevelDb,
      zeroCrossingRate,
      highFreqCutoffRatio,
      bandEnergies,
      waveformPeaks: normPeaks,
    };
  } catch {
    return null;
  } finally {
    if (ctx) {
      await ctx.close().catch(() => undefined);
    }
  }
}

export async function getMediaDuration(
  file: File,
  kind: MediaKind
): Promise<number> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<number>((resolve) => {
      const el = document.createElement(kind === "video" ? "video" : "audio");
      el.preload = "metadata";
      const cleanup = () => {
        el.onloadedmetadata = null;
        el.onerror = null;
      };
      el.onloadedmetadata = () => {
        const d = Number.isFinite(el.duration) ? el.duration : 0;
        cleanup();
        resolve(d);
      };
      el.onerror = () => {
        cleanup();
        resolve(0);
      };
      el.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function extractVideoFramesAndMetrics(
  file: File,
  frameCount = 8
): Promise<{
  videoMetrics: ClientVideoMetrics;
  frames: ExtractedFrame[];
}> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () =>
        reject(new Error("Impossible de décoder les métadonnées vidéo."));
      video.src = url;
    });

    const width = video.videoWidth || 0;
    const height = video.videoHeight || 0;
    const durationSec = Number.isFinite(video.duration) ? video.duration : 0;
    const divisor = width && height ? gcd(width, height) : 1;
    const aspectRatio =
      width && height
        ? `${Math.round(width / divisor)}:${Math.round(height / divisor)}`
        : "inconnu";

    const videoMetrics: ClientVideoMetrics = {
      width,
      height,
      aspectRatio,
      durationSec,
    };

    const frames: ExtractedFrame[] = [];
    if (width > 0 && height > 0 && durationSec > 0.2) {
      const targetWidth = Math.min(896, width);
      const scale = targetWidth / width;
      const targetHeight = Math.max(1, Math.round(height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        const count = Math.max(1, Math.min(frameCount, durationSec < 4 ? 4 : frameCount));
        const usableDuration = Math.max(0.1, durationSec - 0.15);

        for (let i = 0; i < count; i++) {
          const t =
            count === 1
              ? usableDuration * 0.5
              : 0.08 + (usableDuration * i) / (count - 1);
          const clampedT = Math.min(durationSec - 0.05, Math.max(0, t));

          await new Promise<void>((resolve) => {
            let done = false;
            const finish = () => {
              if (done) return;
              done = true;
              window.clearTimeout(timeout);
              video.removeEventListener("seeked", finish);
              resolve();
            };
            const timeout = window.setTimeout(finish, 2500);
            video.addEventListener("seeked", finish, { once: true });
            video.currentTime = clampedT;
          });

          ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          const commaIdx = dataUrl.indexOf(",");
          frames.push({
            timestampSec: Number(clampedT.toFixed(1)),
            mimeType: "image/jpeg",
            dataUrl,
            base64Data: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : "",
          });
        }
      }
    }

    return { videoMetrics, frames };
  } finally {
    video.pause();
    video.src = "";
    URL.revokeObjectURL(url);
  }
}

export async function createThumbnailFrames(
  frames: ExtractedFrame[],
  maxWidth = 360
): Promise<Array<{ timestampSec: number; dataUrl: string }>> {
  const out: Array<{ timestampSec: number; dataUrl: string }> = [];
  for (const frame of frames.slice(0, 6)) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject();
        el.src = frame.dataUrl;
      });
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) continue;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      out.push({
        timestampSec: frame.timestampSec,
        dataUrl: canvas.toDataURL("image/jpeg", 0.65),
      });
    } catch {
      // skip frame if resize fails
    }
  }
  return out;
}
