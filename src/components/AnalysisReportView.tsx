import { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Printer,
  Send,
  ShieldAlert,
  Play,
  ArrowLeft,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  DECISION_LABELS,
  SEVERITY_META,
  VERDICT_META,
  type FollowUpMessage,
  type ForensicSignal,
  type RecruiterDecision,
  type SignalSeverity,
  type StoredMediaReport,
} from "../types";
import { formatBytes, formatDateFr, formatTimestamp } from "../utils/mediaAnalysis";
import { exportReportHtml, exportReportJson } from "../utils/exportReport";
import { MediaForensicPlayer } from "./MediaForensicPlayer";
import { SignalSpectrumPanel } from "./SignalSpectrumPanel";

interface AnalysisReportViewProps {
  report: StoredMediaReport;
  mediaUrl: string | null;
  onUpdateDecision: (id: string, decision: RecruiterDecision) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onAppendFollowUp: (id: string, messages: FollowUpMessage[]) => void;
  onNewAnalysis: () => void;
}

const SUGGESTED_PROMPTS = [
  "Rédige un court email courtois pour proposer un entretien en direct.",
  "Quels moments dois-je revérifier en priorité avec le candidat ?",
  "Ces indices peuvent-ils venir d’une simple mauvaise connexion ?",
];

export function AnalysisReportView({
  report,
  mediaUrl,
  onUpdateDecision,
  onUpdateNotes,
  onAppendFollowUp,
  onNewAnalysis,
}: AnalysisReportViewProps) {
  const [severityFilter, setSeverityFilter] = useState<"all" | SignalSeverity>("all");
  const [seekRequest, setSeekRequest] = useState<{
    timestamp: number;
    seq: number;
  } | null>(null);
  const [activeSignalId, setActiveSignalId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [questionInput, setQuestionInput] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  const verdictMeta = VERDICT_META[report.analysis.verdict];
  const VerdictIcon =
    report.analysis.verdict === "authentique_probable"
      ? CheckCircle2
      : report.analysis.verdict === "verification_recommandee"
      ? AlertTriangle
      : ShieldAlert;

  const filteredSignals =
    severityFilter === "all"
      ? report.analysis.signals
      : report.analysis.signals.filter((s) => s.severity === severityFilter);

  const alertCount = report.analysis.signals.filter(
    (s) => s.severity === "alerte"
  ).length;
  const vigilanceCount = report.analysis.signals.filter(
    (s) => s.severity === "vigilance"
  ).length;
  const normalCount = report.analysis.signals.filter(
    (s) => s.severity === "normal"
  ).length;

  const handleJump = (signal: ForensicSignal) => {
    setActiveSignalId(signal.id);
    setSeekRequest({ timestamp: signal.timestampStart, seq: Date.now() });
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const submitQuestion = async (rawQuestion: string) => {
    const q = rawQuestion.trim();
    if (!q || isAsking) return;
    setAskError(null);
    setIsAsking(true);

    const userMsg: FollowUpMessage = {
      role: "user",
      content: q,
      createdAt: new Date().toISOString(),
    };

    try {
      const signalsSummary = report.analysis.signals
        .map(
          (s) =>
            `- [${SEVERITY_META[s.severity].label}] ${formatTimestamp(
              s.timestampStart
            )} ${s.title} : ${s.description}`
        )
        .join("\n");

      const response = await fetch("/api/follow-up", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: q,
          reportSummary: report.analysis.executiveSummary,
          signalsSummary,
          candidateName: report.candidateName,
          roleTitle: report.roleTitle,
          fileName: report.fileName,
          history: report.followUpHistory.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || "Impossible d’obtenir une réponse pour le moment."
        );
      }

      const assistantMsg: FollowUpMessage = {
        role: "assistant",
        content: data.answer,
        createdAt: new Date().toISOString(),
      };

      onAppendFollowUp(report.id, [userMsg, assistantMsg]);
      setQuestionInput("");
    } catch (err) {
      setAskError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue lors de l’envoi de votre question."
      );
    } finally {
      setIsAsking(false);
    }
  };

  const riskBarColor =
    report.analysis.confidenceScore >= 65
      ? "#DC2626"
      : report.analysis.confidenceScore >= 35
      ? "#D97706"
      : "#16A34A";

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10">
      {/* Top context & export bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <button
          type="button"
          onClick={onNewAnalysis}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A] self-start cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Nouvelle analyse</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportReportJson(report)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode2 className="h-3.5 w-3.5" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => exportReportHtml(report)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#334155] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Rapport HTML</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#162C49] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Imprimer</span>
          </button>
        </div>
      </div>

      {/* Executive verdict panel */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5 print-break-inside-avoid">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="space-y-2.5 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
              <span>{report.mediaType === "video" ? "Vidéo" : "Audio"}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-data">
                {formatTimestamp(report.durationSec)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-data">
                {formatBytes(report.fileSizeBytes)}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDateFr(report.createdAt)}</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] truncate">
              {report.candidateName || report.fileName}
            </h1>

            <p className="text-xs text-[#475569]">
              {report.roleTitle ? `${report.roleTitle} · ` : ""}
              {report.fileName}
              {report.analysisMode === "frames_and_metrics"
                ? " · Inspection sur images clés et mesures acoustiques"
                : " · Inspection intégrale du média"}
            </p>
          </div>

          {/* Screening index block */}
          <div className="md:w-64 shrink-0 md:text-right space-y-2">
            <div
              className={`inline-flex items-center gap-1.5 text-sm font-semibold ${verdictMeta.textClass}`}
            >
              <VerdictIcon className="h-4 w-4 shrink-0" />
              <span>{verdictMeta.label}</span>
            </div>

            <div className="space-y-1">
              <div className="flex items-baseline justify-between md:justify-end gap-2">
                <span className="text-xs text-[#64748B]">
                  Indice de vigilance IA
                </span>
                <span className="font-mono-data text-2xl font-bold text-[#0F172A]">
                  {report.analysis.confidenceScore}
                  <span className="text-xs font-normal text-[#64748B]">
                    /100
                  </span>
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, report.analysis.confidenceScore))}%`,
                    backgroundColor: riskBarColor,
                  }}
                />
              </div>
            </div>
          </div>
        </div>

        <p className="pt-4 border-t border-[#E5E7EB] text-[15px] text-[#334155] leading-relaxed">
          {report.analysis.executiveSummary}
        </p>

        {/* Key summary strip (single-line unboxed facts) */}
        <div className="pt-3 border-t border-[#E5E7EB] grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <p className="text-[#64748B]">Points d’alerte</p>
            <p className="mt-0.5 font-mono-data text-base font-semibold text-[#B91C1C]">
              {alertCount}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Points de vigilance</p>
            <p className="mt-0.5 font-mono-data text-base font-semibold text-[#B45309]">
              {vigilanceCount}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Contrôles normaux</p>
            <p className="mt-0.5 font-mono-data text-base font-semibold text-[#15803D]">
              {normalCount}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Décision recruteur</p>
            <p className="mt-0.5 text-sm font-semibold text-[#0F172A]">
              {DECISION_LABELS[report.decision]}
            </p>
          </div>
        </div>
      </section>

      {/* Synchronized forensic player & waveform */}
      <MediaForensicPlayer
        mediaUrl={mediaUrl}
        mediaType={report.mediaType}
        fileName={report.fileName}
        durationSec={report.durationSec}
        waveformPeaks={report.audioMetrics?.waveformPeaks || []}
        signals={report.analysis.signals}
        previewFrames={report.previewFrames}
        seekRequest={seekRequest}
        onSelectSignal={(sig) => setActiveSignalId(sig.id)}
      />

      {/* Signals list + Technical checks */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Indices observés
          </h2>

          <div
            className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-lg self-start sm:self-auto overflow-x-auto no-print"
            role="tablist"
            aria-label="Filtrer les indices par niveau"
          >
            {(
              [
                { id: "all", label: `Tous (${report.analysis.signals.length})` },
                { id: "alerte", label: `Alerte (${alertCount})` },
                { id: "vigilance", label: `Vigilance (${vigilanceCount})` },
                { id: "normal", label: `Normal (${normalCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={severityFilter === tab.id}
                onClick={() => setSeverityFilter(tab.id)}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  severityFilter === tab.id
                    ? "bg-white text-[#0F172A] shadow-xs"
                    : "text-[#475569] hover:text-[#0F172A]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredSignals.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-[#64748B]">
            Aucun indice ne correspond à ce filtre.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E7EB]">
            {filteredSignals.map((sig) => {
              const sev = SEVERITY_META[sig.severity];
              const isSelected = activeSignalId === sig.id;
              return (
                <div
                  key={sig.id}
                  className={`px-6 py-5 transition-colors print-break-inside-avoid ${
                    isSelected ? "bg-[#F8FAFC]" : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className={`font-semibold ${sev.textClass}`}>
                          {sev.label}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD5E1]">
                          ·
                        </span>
                        <span className="text-[#64748B]">
                          {CATEGORY_LABELS[sig.category] || sig.category}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[#0F172A]">
                        {sig.title}
                      </h3>
                      <p className="text-sm text-[#334155] leading-relaxed">
                        {sig.description}
                      </p>
                      <p className="text-xs text-[#64748B] leading-relaxed">
                        <strong className="font-medium text-[#475569]">
                          Observation :
                        </strong>{" "}
                        {sig.evidenceDetail}
                      </p>
                      <p className="text-xs text-[#1E3A5F] leading-relaxed pt-0.5">
                        <strong className="font-medium">
                          Comment vérifier :
                        </strong>{" "}
                        {sig.verificationAdvice}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleJump(sig)}
                      className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-mono-data font-medium text-[#0F172A] hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap shrink-0 cursor-pointer no-print"
                      title="Aller à cet instant dans le lecteur"
                    >
                      <Play className="h-3 w-3" />
                      <span>
                        {formatTimestamp(sig.timestampStart)} –{" "}
                        {formatTimestamp(sig.timestampEnd)}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Two-column: Technical checks + Transcript & Interview questions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 print-break-inside-avoid">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Points de contrôle techniques
          </h2>
          <div className="divide-y divide-[#E5E7EB]">
            {report.analysis.technicalChecks.map((check, idx) => {
              const meta = SEVERITY_META[check.status];
              return (
                <div key={idx} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-medium text-[#0F172A]">
                      {check.label}
                    </span>
                    <span
                      className={`text-xs font-semibold shrink-0 ${meta.textClass}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    {check.detail}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-6 bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 print-break-inside-avoid">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Questions pour un entretien en direct
            </h2>
          </div>
          <ol className="space-y-3">
            {report.analysis.interviewQuestions.map((q, idx) => (
              <li
                key={idx}
                className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB] last:border-b-0 last:pb-0"
              >
                <div className="text-sm text-[#334155] leading-relaxed">
                  <span className="font-mono-data text-xs text-[#64748B] mr-2">
                    0{idx + 1}.
                  </span>
                  {q}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(q, `q-${idx}`)}
                  aria-label="Copier la question"
                  className="p-1.5 text-[#64748B] hover:text-[#1E3A5F] rounded-md shrink-0 cursor-pointer no-print"
                >
                  {copiedKey === `q-${idx}` ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </li>
            ))}
          </ol>

          {report.analysis.transcriptExcerpt && (
            <div className="pt-3 border-t border-[#E5E7EB] space-y-1">
              <p className="text-xs font-medium text-[#334155]">
                Aperçu du propos entendu
              </p>
              <p className="text-xs text-[#64748B] italic leading-relaxed">
                « {report.analysis.transcriptExcerpt} »
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Local acoustic spectrum & SHA-256 integrity */}
      <SignalSpectrumPanel
        audioMetrics={report.audioMetrics}
        videoMetrics={report.videoMetrics}
        sha256={report.sha256}
      />

      {/* Recruiter decision & private notes */}
      <section className="bg-white border border-[#E4E7EC] rounded-xl p-6 space-y-4 print-break-inside-avoid">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Décision et notes du recruteur
          </h2>
          <span className="text-xs text-[#64748B]">
            Synchronisé dans votre dossier candidat
          </span>
        </div>

        <div className="flex flex-wrap gap-2 no-print">
          {(Object.keys(DECISION_LABELS) as RecruiterDecision[]).map((key) => {
            const active = report.decision === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => onUpdateDecision(report.id, key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#0B1F3A] border-[#0B1F3A] text-white"
                    : "bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]"
                }`}
              >
                {DECISION_LABELS[key]}
              </button>
            );
          })}
        </div>

        <textarea
          rows={3}
          maxLength={2000}
          value={report.privateNotes}
          onChange={(e) => onUpdateNotes(report.id, e.target.value)}
          placeholder="Consignez vos observations d’entretien, retours du manager ou suites données…"
          className="w-full rounded-lg border border-[#CBD5E1] bg-white px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none resize-none"
        />
      </section>

      {/* Interactive follow-up panel */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 no-print">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Approfondir ce rapport
          </h2>
          <p className="text-xs text-[#64748B]">
            Posez une question précise sur les indices détectés ou demandez un
            modèle de message professionnel pour le candidat.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isAsking}
              onClick={() => submitQuestion(prompt)}
              className="text-left text-xs text-[#334155] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E5E7EB] rounded-lg px-3 py-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {report.followUpHistory.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-[#E5E7EB]">
            {report.followUpHistory.map((msg, idx) => (
              <div
                key={idx}
                className={`rounded-lg px-4 py-3 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-[#F1F5F9] text-[#0F172A] ml-auto max-w-xl"
                    : "bg-white border border-[#E5E7EB] text-[#334155] whitespace-pre-wrap"
                }`}
              >
                <p className="text-[11px] font-medium text-[#64748B] mb-1">
                  {msg.role === "user" ? "Vous" : "Analyse complémentaire"}
                </p>
                <p>{msg.content}</p>
              </div>
            ))}
          </div>
        )}

        {askError && (
          <p className="text-xs text-[#B91C1C]" role="alert">
            {askError}
          </p>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitQuestion(questionInput);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={questionInput}
            onChange={(e) => setQuestionInput(e.target.value)}
            disabled={isAsking}
            placeholder="Posez une question sur ce dossier…"
            className="flex-1 rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none disabled:bg-[#F8FAFC]"
          />
          <button
            type="submit"
            disabled={isAsking || !questionInput.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-4 py-2 text-sm font-medium text-white hover:bg-[#162C49] disabled:bg-[#CBD5E1] disabled:text-[#64748B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="h-3.5 w-3.5" />
            <span>{isAsking ? "Envoi…" : "Envoyer"}</span>
          </button>
        </form>
      </section>

      {/* Methodological disclaimer */}
      <footer className="pt-2 text-xs text-[#64748B] leading-relaxed">
        <strong className="font-medium text-[#475569]">
          Limites méthodologiques :
        </strong>{" "}
        {report.analysis.limitations}
      </footer>
    </div>
  );
}
