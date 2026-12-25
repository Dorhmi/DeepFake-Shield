import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import path from "path";
import fs from "fs";
import { GoogleGenAI } from "@google/genai";

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const ALLOWED_VIDEO_MIMES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "video/x-m4v",
  "video/mpeg",
]);

const ALLOWED_AUDIO_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a",
  "audio/aac",
  "audio/ogg",
  "audio/webm",
  "audio/flac",
]);

const ALLOWED_FRAME_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

const MAX_INLINE_BASE64_LENGTH = 22 * 1024 * 1024; // ~16.5 MB raw binary
const MAX_FRAME_BASE64_LENGTH = 2 * 1024 * 1024;
const MAX_FRAMES = 10;

interface FrameInput {
  timestampSec: number;
  mimeType: string;
  base64Data: string;
}

interface AnalyzeRequestBody {
  analysisMode?: "native_media" | "frames_and_metrics";
  mediaType?: "video" | "audio";
  mimeType?: string;
  base64Data?: string;
  frames?: FrameInput[];
  fileName?: string;
  fileSizeBytes?: number;
  durationSec?: number;
  candidateName?: string;
  roleTitle?: string;
  recruiterNotes?: string;
  audioMetrics?: {
    sampleRate?: number;
    channels?: number;
    silenceRatio?: number;
    dynamicRangeDb?: number;
    peakLevelDb?: number;
    zeroCrossingRate?: number;
    highFreqCutoffRatio?: number;
    bandEnergies?: {
      low?: number;
      mid?: number;
      high?: number;
      ultraHigh?: number;
    };
  } | null;
  videoMetrics?: {
    width?: number;
    height?: number;
    aspectRatio?: string;
  } | null;
}

interface FollowUpBody {
  question?: string;
  reportSummary?: string;
  signalsSummary?: string;
  candidateName?: string;
  roleTitle?: string;
  fileName?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

const ANALYSIS_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    verdict: {
      type: "string",
      enum: [
        "authentique_probable",
        "verification_recommandee",
        "indices_manipulation",
      ],
      description:
        "Conclusion globale prudente : authentique_probable, verification_recommandee, ou indices_manipulation.",
    },
    riskLevel: {
      type: "string",
      enum: ["faible", "modere", "eleve"],
      description: "Niveau de vigilance recommandé pour le recruteur.",
    },
    confidenceScore: {
      type: "integer",
      description:
        "Indice indicatif de risque de manipulation entre 0 (très faible indice) et 100 (très forts indices). Ce score n'est jamais une preuve absolue.",
    },
    executiveSummary: {
      type: "string",
      description:
        "Synthèse exécutive claire en 3 à 4 phrases en français, factuelle, nuancée et directement exploitable par un recruteur.",
    },
    signals: {
      type: "array",
      description:
        "Liste des indices visuels, acoustiques ou comportementaux observés dans le média (entre 3 et 8 observations concrètes).",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          category: {
            type: "string",
            enum: [
              "synchronisation_labiale",
              "clignements_regard",
              "contours_visage",
              "eclairage_reflets",
              "arriere_plan",
              "prosodie_cadence",
              "synthese_vocale",
              "bruit_fond",
              "montage_coupure",
              "artefacts_frequence",
              "coherence_discours",
            ],
          },
          title: { type: "string" },
          severity: {
            type: "string",
            enum: ["normal", "vigilance", "alerte"],
          },
          timestampStart: {
            type: "number",
            description: "Horodatage de début en secondes (>= 0).",
          },
          timestampEnd: {
            type: "number",
            description: "Horodatage de fin en secondes (>= timestampStart).",
          },
          description: { type: "string" },
          evidenceDetail: { type: "string" },
          verificationAdvice: { type: "string" },
        },
        required: [
          "id",
          "category",
          "title",
          "severity",
          "timestampStart",
          "timestampEnd",
          "description",
          "evidenceDetail",
          "verificationAdvice",
        ],
      },
    },
    technicalChecks: {
      type: "array",
      description:
        "Contrôles techniques synthétiques couvrant l'image et/ou le son.",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          status: {
            type: "string",
            enum: ["normal", "vigilance", "alerte"],
          },
          detail: { type: "string" },
        },
        required: ["label", "status", "detail"],
      },
    },
    transcriptExcerpt: {
      type: "string",
      description:
        "Courte transcription ou observation factuelle du discours entendu (indiquer si non disponible en mode images clés seules).",
    },
    interviewQuestions: {
      type: "array",
      description:
        "3 questions concrètes et naturelles à poser lors d'un entretien en direct pour confirmer l'authenticité du candidat sans l'accuser.",
      items: { type: "string" },
    },
    limitations: {
      type: "string",
      description:
        "Rappel méthodologique clair précisant les limites de l'analyse automatique et l'importance de la vérification humaine.",
    },
  },
  required: [
    "verdict",
    "riskLevel",
    "confidenceScore",
    "executiveSummary",
    "signals",
    "technicalChecks",
    "transcriptExcerpt",
    "interviewQuestions",
    "limitations",
  ],
};

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function normalizeMime(mime: unknown): string {
  if (typeof mime !== "string") return "";
  return mime.split(";")[0].trim().toLowerCase();
}

function formatDurationSec(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function buildApiErrorMessage(err: unknown): { status: number; message: string } {
  const anyErr = err as { status?: number; code?: number; message?: string };
  const statusCode = anyErr?.status || anyErr?.code || 500;
  const rawMessage = typeof anyErr?.message === "string" ? anyErr.message : "";

  if (
    statusCode === 403 ||
    statusCode === 401 ||
    rawMessage.includes("API_KEY_INVALID") ||
    rawMessage.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      message:
        "La clé d'analyse n'est pas valide ou n'a pas les permissions requises. Veuillez vérifier votre configuration dans Paramètres > Secrets.",
    };
  }

  if (statusCode === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Le quota d'analyse est temporairement atteint. Veuillez patienter quelques instants avant de relancer.",
    };
  }

  if (statusCode === 400 && rawMessage.toLowerCase().includes("payload")) {
    return {
      status: 413,
      message:
        "Le fichier média est trop volumineux pour l'analyse directe. Essayez une vidéo plus courte ou compressez-la.",
    };
  }

  return {
    status: statusCode >= 400 && statusCode < 600 ? statusCode : 500,
    message:
      rawMessage ||
      "Une erreur est survenue lors de l'analyse du média. Veuillez réessayer.",
  };
}

async function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "30mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/analyze", async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error:
          "Le service d'analyse n'est pas configuré. Veuillez vérifier la clé dans Paramètres > Secrets.",
      });
      return;
    }

    const body = (req.body || {}) as AnalyzeRequestBody;
    const analysisMode =
      body.analysisMode === "frames_and_metrics"
        ? "frames_and_metrics"
        : "native_media";
    const mediaType = body.mediaType === "audio" ? "audio" : "video";
    const fileName = sanitizeString(body.fileName, 180) || "media_candidat";
    const candidateName = sanitizeString(body.candidateName, 120);
    const roleTitle = sanitizeString(body.roleTitle, 120);
    const recruiterNotes = sanitizeString(body.recruiterNotes, 800);
    const durationSec =
      typeof body.durationSec === "number" && Number.isFinite(body.durationSec)
        ? Math.max(0, Math.min(body.durationSec, 7200))
        : 0;
    const fileSizeBytes =
      typeof body.fileSizeBytes === "number" && Number.isFinite(body.fileSizeBytes)
        ? Math.max(0, body.fileSizeBytes)
        : 0;

    const inputParts: Array<Record<string, unknown>> = [];

    if (analysisMode === "native_media") {
      const mimeType = normalizeMime(body.mimeType);
      const base64Data =
        typeof body.base64Data === "string" ? body.base64Data.trim() : "";

      if (!base64Data || base64Data.length > MAX_INLINE_BASE64_LENGTH) {
        res.status(400).json({
          error:
            "Le fichier transmis est vide ou dépasse la taille maximale autorisée pour une analyse directe.",
        });
        return;
      }

      if (mediaType === "video" && !ALLOWED_VIDEO_MIMES.has(mimeType)) {
        res.status(400).json({
          error: `Format vidéo non pris en charge (${mimeType || "inconnu"}). Formats acceptés : MP4, WebM, MOV, MPEG.`,
        });
        return;
      }

      if (mediaType === "audio" && !ALLOWED_AUDIO_MIMES.has(mimeType)) {
        res.status(400).json({
          error: `Format audio non pris en charge (${mimeType || "inconnu"}). Formats acceptés : MP3, WAV, M4A, AAC, OGG, WebM, FLAC.`,
        });
        return;
      }

      inputParts.push({
        type: mediaType,
        mime_type: mimeType === "audio/mp3" ? "audio/mpeg" : mimeType === "audio/x-m4a" || mimeType === "audio/m4a" ? "audio/mp4" : mimeType === "audio/x-wav" || mimeType === "audio/wave" ? "audio/wav" : mimeType,
        data: base64Data,
      });
    } else {
      const frames = Array.isArray(body.frames) ? body.frames.slice(0, MAX_FRAMES) : [];
      if (frames.length === 0) {
        res.status(400).json({
          error:
            "Aucune image clé n'a pu être extraite de cette vidéo. Essayez un autre format (MP4 ou WebM).",
        });
        return;
      }

      for (const frame of frames) {
        const mimeType = normalizeMime(frame.mimeType);
        const base64Data =
          typeof frame.base64Data === "string" ? frame.base64Data.trim() : "";
        if (
          !ALLOWED_FRAME_MIMES.has(mimeType) ||
          !base64Data ||
          base64Data.length > MAX_FRAME_BASE64_LENGTH
        ) {
          continue;
        }
        const ts =
          typeof frame.timestampSec === "number" && Number.isFinite(frame.timestampSec)
            ? Math.max(0, frame.timestampSec)
            : 0;
        inputParts.push({
          type: "text",
          text: `Image clé extraite à t=${ts.toFixed(1)}s (${formatDurationSec(ts)})`,
        });
        inputParts.push({
          type: "image",
          mime_type: mimeType,
          data: base64Data,
        });
      }

      if (inputParts.length === 0) {
        res.status(400).json({
          error: "Les images extraites ne sont pas dans un format exploitable.",
        });
        return;
      }
    }

    const metricsLines: string[] = [
      `Nom du fichier : ${fileName}`,
      `Type de média : ${mediaType === "video" ? "Vidéo" : "Audio"}`,
      `Mode d'inspection : ${
        analysisMode === "native_media"
          ? "Fichier média intégral (piste native)"
          : "Échantillonnage haute résolution d'images clés + mesures acoustiques locales"
      }`,
      `Taille : ${(fileSizeBytes / (1024 * 1024)).toFixed(2)} Mo`,
      `Durée : ${durationSec.toFixed(1)} s (${formatDurationSec(durationSec)})`,
    ];

    if (candidateName) metricsLines.push(`Candidat : ${candidateName}`);
    if (roleTitle) metricsLines.push(`Poste visé : ${roleTitle}`);
    if (recruiterNotes) metricsLines.push(`Contexte / notes du recruteur : ${recruiterNotes}`);

    if (body.videoMetrics) {
      const vm = body.videoMetrics;
      if (vm.width && vm.height) {
        metricsLines.push(
          `Résolution vidéo : ${vm.width}x${vm.height} (${vm.aspectRatio || "n/a"})`
        );
      }
    }

    if (body.audioMetrics) {
      const am = body.audioMetrics;
      const parts: string[] = [];
      if (am.sampleRate) parts.push(`Fréquence d'échantillonnage: ${am.sampleRate} Hz`);
      if (am.channels) parts.push(`Canaux: ${am.channels}`);
      if (typeof am.silenceRatio === "number")
        parts.push(`Ratio de silence: ${(am.silenceRatio * 100).toFixed(1)}%`);
      if (typeof am.dynamicRangeDb === "number")
        parts.push(`Facteur de crête / dynamique: ${am.dynamicRangeDb.toFixed(1)} dB`);
      if (typeof am.peakLevelDb === "number")
        parts.push(`Niveau crête: ${am.peakLevelDb.toFixed(1)} dBFS`);
      if (typeof am.zeroCrossingRate === "number")
        parts.push(`Taux de passage par zéro: ${am.zeroCrossingRate.toFixed(3)}`);
      if (typeof am.highFreqCutoffRatio === "number")
        parts.push(
          `Ratio énergie haute fréquence (>6 kHz): ${(am.highFreqCutoffRatio * 100).toFixed(2)}%`
        );
      if (am.bandEnergies) {
        parts.push(
          `Répartition spectrale (basses/médiums/aigus/très aigus): ${Number(am.bandEnergies.low || 0).toFixed(0)}% / ${Number(am.bandEnergies.mid || 0).toFixed(0)}% / ${Number(am.bandEnergies.high || 0).toFixed(0)}% / ${Number(am.bandEnergies.ultraHigh || 0).toFixed(0)}%`
        );
      }
      if (parts.length > 0) {
        metricsLines.push(`Mesures acoustiques calculées localement : ${parts.join(" | ")}`);
      }
    }

    const promptText = `Analyse ce média reçu dans le cadre d'un processus de recrutement afin de rechercher des indices possibles de manipulation, de synthèse vocale, de clonage audio ou de deepfake vidéo par intelligence artificielle.

Données techniques du fichier :
${metricsLines.join("\n")}

Consignes d'examen rigoureuses :
1. Examine uniquement ce que tu observes réellement dans le média et les mesures techniques ci-dessus. N'invente jamais d'artefacts non observables.
2. Si le média semble naturel et cohérent (compression normale, bruit ambiant cohérent, prosodie humaine, expressions naturelles), indique honnêtement un verdict "authentique_probable" avec un indice faible et des points de vigilance proportionnés.
3. Si certains passages méritent un contrôle humain (éclairage artificiel ambigu, léger décalage labial, coupure de montage, prosodie très monotone, bande passante coupée ou flou suspect autour des contours), explique précisément pourquoi et indique un horodatage (timestampStart / timestampEnd) situé entre 0 et ${Math.max(1, Math.round(durationSec || 60))} secondes.
4. S'il s'agit d'un mode "images clés + mesures acoustiques", précise honnêtement dans les limites que la piste audio continue n'a pas été écoutée directement, mais analyse en détail la cohérence visuelle inter-images (contours, mains, dents, lunettes, reflets, arrière-plan, symétrie du visage, éclairage) ainsi que les mesures spectrales fournies.
5. Distingue clairement les artefacts de compression vidéo/audio ordinaires (webcam d'entrée de gamme, filtre de floutage d'arrière-plan, microphone Bluetooth) des véritables indices de génération synthétique.
6. Fournis 3 questions bienveillantes et concrètes que le recruteur pourra poser en direct pour vérifier spontanément le profil du candidat.
7. Tout le texte doit être rédigé en français professionnel, neutre, précis et respectueux (rappelle qu'un outil automatisé assiste la décision humaine et ne constitue jamais une preuve définitive).`;

    inputParts.push({ type: "text", text: promptText });

    const systemInstruction =
      "Tu es un analyste senior spécialisé en intégrité des médias audiovisuels pour les équipes de recrutement. Ton rôle est d'aider les recruteurs à repérer des indices objectifs de manipulation ou de génération par intelligence artificielle (deepfake vidéo, échange de visage, synchronisation labiale synthétique, clonage ou synthèse vocale, montage dissimulé) tout en évitant les faux positifs liés à une mauvaise webcam, un flou d'arrière-plan ou une compression réseau. Tu réponds exclusivement en français avec une rigueur analytique et un ton mesuré.";

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: systemInstruction,
        input: inputParts as unknown as string,
        generation_config: {
          thinking_level: "medium",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: ANALYSIS_RESPONSE_SCHEMA,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({
          error: "Le moteur d'analyse n'a renvoyé aucun résultat exploitable.",
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          res.status(502).json({
            error: "La réponse d'analyse n'a pas pu être interprétée correctement.",
          });
          return;
        }
        parsed = JSON.parse(jsonMatch[0]);
      }

      res.json({
        analysis: parsed,
        analysisMode,
        analyzedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error("Analysis error:", err);
      const { status, message } = buildApiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  app.post("/api/follow-up", async (req: Request, res: Response) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(500).json({
        error: "Le service n'est pas configuré. Vérifiez Paramètres > Secrets.",
      });
      return;
    }

    const body = (req.body || {}) as FollowUpBody;
    const question = sanitizeString(body.question, 1000);
    if (!question) {
      res.status(400).json({ error: "Veuillez saisir une question." });
      return;
    }

    const reportSummary = sanitizeString(body.reportSummary, 2500);
    const signalsSummary = sanitizeString(body.signalsSummary, 4000);
    const candidateName = sanitizeString(body.candidateName, 120) || "le candidat";
    const roleTitle = sanitizeString(body.roleTitle, 120);
    const fileName = sanitizeString(body.fileName, 180);

    const history = Array.isArray(body.history)
      ? body.history
          .slice(-6)
          .filter(
            (m) =>
              (m.role === "user" || m.role === "assistant") &&
              typeof m.content === "string"
          )
          .map(
            (m) =>
              `${m.role === "user" ? "Recruteur" : "Analyste"} : ${sanitizeString(m.content, 1200)}`
          )
      : [];

    const prompt = `Contexte du dossier d'analyse :
- Fichier : ${fileName || "Non précisé"}
- Candidat : ${candidateName}${roleTitle ? ` (${roleTitle})` : ""}
- Synthèse du rapport : ${reportSummary}
- Indices relevés :
${signalsSummary}
${history.length > 0 ? `\nÉchanges précédents :\n${history.join("\n")}\n` : ""}
Question actuelle du recruteur :
${question}

Réponds en français de façon claire, concise, structurée et immédiatement actionnable pour un recruteur. Ne dépasse pas 250 mots sauf si le recruteur demande un email ou un script complet. Reste prudent, factuel et respectueux vis-à-vis du candidat.`;

    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "Tu assistes un recruteur dans l'interprétation prudente d'un rapport d'analyse média (vidéo/audio) et dans la préparation d'une vérification humaine équitable. Tu réponds exclusivement en français, sans jargon technique excessif.",
        input: prompt,
        generation_config: {
          thinking_level: "low",
        },
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({
          error: "Aucune réponse n'a pu être générée pour cette question.",
        });
        return;
      }

      res.json({ answer });
    } catch (err) {
      console.error("Follow-up error:", err);
      const { status, message } = buildApiErrorMessage(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (req: Request, res: Response) => {
        if (req.path.startsWith("/api/")) {
          res.status(404).json({ error: "Route introuvable" });
          return;
        }
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Véris server running on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
