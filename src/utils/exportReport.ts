import {
  CATEGORY_LABELS,
  DECISION_LABELS,
  SEVERITY_META,
  VERDICT_META,
  type StoredMediaReport,
} from "../types";
import { formatBytes, formatDateFr, formatTimestamp } from "./mediaAnalysis";

function escapeHtml(text: string): string {
  return String(text ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "dossier"
  );
}

export function exportReportJson(report: StoredMediaReport): void {
  const payload = {
    plateforme: "DeepFake Shield",
    genereLe: new Date().toISOString(),
    dossier: {
      fichier: report.fileName,
      tailleOctets: report.fileSizeBytes,
      typeMedia: report.mediaType,
      mimeType: report.mimeType,
      dureeSecondes: report.durationSec,
      empreinteSha256: report.sha256,
      candidat: report.candidateName,
      poste: report.roleTitle,
      decisionRecruteur: DECISION_LABELS[report.decision],
      notesRecruteur: report.privateNotes,
      modeAnalyse: report.analysisMode,
      analyseLe: report.createdAt,
    },
    analyse: report.analysis,
    mesuresAudio: report.audioMetrics
      ? {
          sampleRate: report.audioMetrics.sampleRate,
          channels: report.audioMetrics.channels,
          silenceRatio: report.audioMetrics.silenceRatio,
          dynamicRangeDb: report.audioMetrics.dynamicRangeDb,
          peakLevelDb: report.audioMetrics.peakLevelDb,
          bandEnergies: report.audioMetrics.bandEnergies,
        }
      : null,
    mesuresVideo: report.videoMetrics,
  };

  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json;charset=utf-8",
  });
  triggerDownload(
    blob,
    `veris-rapport-${safeSlug(report.candidateName || report.fileName)}.json`
  );
}

export function exportReportHtml(report: StoredMediaReport): void {
  const verdict = VERDICT_META[report.analysis.verdict];
  const signalsRows = report.analysis.signals
    .map((sig) => {
      const sev = SEVERITY_META[sig.severity];
      return `
        <tr>
          <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-family:monospace;white-space:nowrap;">${escapeHtml(formatTimestamp(sig.timestampStart))} – ${escapeHtml(formatTimestamp(sig.timestampEnd))}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;"><strong>${escapeHtml(sig.title)}</strong><div style="color:#64748b;font-size:12px;">${escapeHtml(CATEGORY_LABELS[sig.category] || sig.category)}</div></td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-weight:600;color:${sig.severity === "alerte" ? "#b91c1c" : sig.severity === "vigilance" ? "#b45309" : "#15803d"};">${escapeHtml(sev.label)}</td>
          <td style="padding:10px 12px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#334155;">${escapeHtml(sig.description)}<div style="margin-top:4px;font-size:12px;color:#475569;"><em>Conseil :</em> ${escapeHtml(sig.verificationAdvice)}</div></td>
        </tr>`;
    })
    .join("");

  const questionsItems = report.analysis.interviewQuestions
    .map((q) => `<li style="margin-bottom:8px;">${escapeHtml(q)}</li>`)
    .join("");

  const html = `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<title>Rapport DeepFake Shield — ${escapeHtml(report.candidateName || report.fileName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; max-width: 920px; margin: 32px auto; padding: 0 24px; line-height: 1.55; background: #fff; }
  h1 { font-size: 24px; margin: 0 0 4px; }
  h2 { font-size: 16px; margin: 28px 0 10px; border-bottom: 1px solid #e5e7eb; padding-bottom: 6px; }
  .meta { color: #475569; font-size: 13px; margin-bottom: 20px; }
  .box { border: 1px solid #e5e7eb; padding: 16px; border-radius: 8px; background: #f8fafc; margin: 16px 0; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; font-size: 12px; color: #64748b; padding: 8px 12px; border-bottom: 1px solid #cbd5e1; }
  .mono { font-family: ui-monospace, SFMono-Regular, monospace; font-size: 12px; word-break: break-all; }
</style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #0f172a;padding-bottom:12px;">
    <div>
      <h1>Rapport d'analyse média — DeepFake Shield</h1>
      <div class="meta" style="margin:0;">Aide à la vérification pour le recrutement · Généré le ${escapeHtml(formatDateFr(new Date().toISOString()))}</div>
    </div>
    <div style="text-align:right;font-weight:700;color:${report.analysis.verdict === "indices_manipulation" ? "#b91c1c" : report.analysis.verdict === "verification_recommandee" ? "#b45309" : "#15803d"};">${escapeHtml(verdict.label)} (${escapeHtml(String(report.analysis.confidenceScore))}/100)</div>
  </div>

  <div class="box">
    <div><strong>Candidat :</strong> ${escapeHtml(report.candidateName || "Non renseigné")} · <strong>Poste :</strong> ${escapeHtml(report.roleTitle || "Non renseigné")}</div>
    <div><strong>Fichier :</strong> ${escapeHtml(report.fileName)} · ${escapeHtml(formatBytes(report.fileSizeBytes))} · ${escapeHtml(formatTimestamp(report.durationSec))} · ${escapeHtml(report.mediaType === "video" ? "Vidéo" : "Audio")}</div>
    <div><strong>Décision recruteur :</strong> ${escapeHtml(DECISION_LABELS[report.decision])}</div>
    <div class="mono" style="margin-top:6px;color:#475569;">SHA-256 : ${escapeHtml(report.sha256)}</div>
  </div>

  <h2>Synthèse</h2>
  <p>${escapeHtml(report.analysis.executiveSummary)}</p>

  <h2>Indices observés</h2>
  <table>
    <thead><tr><th>Moment</th><th>Observation</th><th>Niveau</th><th>Détail & conseil</th></tr></thead>
    <tbody>${signalsRows}</tbody>
  </table>

  <h2>Questions recommandées en entretien direct</h2>
  <ol>${questionsItems}</ol>

  ${report.privateNotes ? `<h2>Notes du recruteur</h2><p>${escapeHtml(report.privateNotes)}</p>` : ""}

  <h2>Limites méthodologiques</h2>
  <p style="font-size:13px;color:#475569;">${escapeHtml(report.analysis.limitations)}</p>
</body>
</html>`;

  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  triggerDownload(
    blob,
    `veris-rapport-${safeSlug(report.candidateName || report.fileName)}.html`
  );
}
