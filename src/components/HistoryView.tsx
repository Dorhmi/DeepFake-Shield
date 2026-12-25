import { useMemo, useState } from "react";
import {
  FileAudio,
  FileVideo,
  Search,
  Trash2,
  ArrowUpRight,
  FolderOpen,
} from "lucide-react";
import {
  DECISION_LABELS,
  VERDICT_META,
  type AnalysisVerdict,
  type MediaKind,
  type StoredMediaReport,
} from "../types";
import { formatDateFr, formatTimestamp } from "../utils/mediaAnalysis";

interface HistoryViewProps {
  reports: StoredMediaReport[];
  onOpenReport: (report: StoredMediaReport) => void;
  onDeleteReport: (id: string) => void;
  onNewAnalysis: () => void;
}

export function HistoryView({
  reports,
  onOpenReport,
  onDeleteReport,
  onNewAnalysis,
}: HistoryViewProps) {
  const [query, setQuery] = useState("");
  const [verdictFilter, setVerdictFilter] = useState<"all" | AnalysisVerdict>("all");
  const [mediaFilter, setMediaFilter] = useState<"all" | MediaKind>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return reports.filter((r) => {
      if (verdictFilter !== "all" && r.analysis.verdict !== verdictFilter) {
        return false;
      }
      if (mediaFilter !== "all" && r.mediaType !== mediaFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.fileName.toLowerCase().includes(q) ||
        r.candidateName.toLowerCase().includes(q) ||
        r.roleTitle.toLowerCase().includes(q)
      );
    });
  }, [reports, query, verdictFilter, mediaFilter]);

  if (reports.length === 0) {
    return (
      <div className="max-w-5xl mx-auto">
        <div className="bg-white border border-[#E5E7EB] rounded-xl px-8 py-16 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-[#F1F5F9] text-[#475569]">
            <FolderOpen className="h-5 w-5" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h1 className="text-lg font-semibold text-[#0F172A]">
              Aucun rapport archivé pour le moment
            </h1>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Vos analyses vidéo et audio apparaîtront ici avec leur synthèse,
              leur empreinte d’intégrité et vos décisions de recrutement.
            </p>
          </div>
          <button
            type="button"
            onClick={onNewAnalysis}
            className="inline-flex items-center justify-center rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#152E52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lancer une première analyse
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Rapports d’analyse
          </h1>
          <p className="text-sm text-[#64748B]">
            Historique sécurisé des analyses rattachées à vos candidats.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewAnalysis}
          className="inline-flex items-center justify-center rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#152E52] whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          Nouvelle analyse
        </button>
      </div>

      {/* Filter toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher un candidat, un poste ou un fichier…"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#1E3A5F] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrer par conclusion"
            value={verdictFilter}
            onChange={(e) =>
              setVerdictFilter(e.target.value as "all" | AnalysisVerdict)
            }
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#334155] focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">Toutes les conclusions</option>
            <option value="authentique_probable">Authentique probable</option>
            <option value="verification_recommandee">
              Vérification recommandée
            </option>
            <option value="indices_manipulation">Indices de manipulation</option>
          </select>

          <select
            aria-label="Filtrer par type de média"
            value={mediaFilter}
            onChange={(e) =>
              setMediaFilter(e.target.value as "all" | MediaKind)
            }
            className="rounded-lg border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-medium text-[#334155] focus:border-[#1E3A5F] focus:outline-none"
          >
            <option value="all">Vidéo & audio</option>
            <option value="video">Vidéos uniquement</option>
            <option value="audio">Audios uniquement</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] bg-[#F8FAFC] text-xs font-medium text-[#64748B]">
                <th className="py-3 px-5">Candidat / fichier</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Conclusion</th>
                <th className="py-3 px-4 text-right">Indice</th>
                <th className="py-3 px-4">Décision</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB] text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-10 px-5 text-center text-sm text-[#64748B]"
                  >
                    Aucun dossier ne correspond à votre recherche.
                  </td>
                </tr>
              ) : (
                filtered.map((report) => {
                  const meta = VERDICT_META[report.analysis.verdict];
                  return (
                    <tr
                      key={report.id}
                      onClick={() => onOpenReport(report)}
                      className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-5 max-w-[260px]">
                        <p className="font-medium text-[#0F172A] truncate">
                          {report.candidateName || report.fileName}
                        </p>
                        <p className="text-xs text-[#64748B] truncate">
                          {report.roleTitle || report.fileName}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs text-[#475569]">
                        <span className="inline-flex items-center gap-1.5">
                          {report.mediaType === "video" ? (
                            <FileVideo className="h-3.5 w-3.5 text-[#64748B]" />
                          ) : (
                            <FileAudio className="h-3.5 w-3.5 text-[#64748B]" />
                          )}
                          <span>
                            {report.mediaType === "video" ? "Vidéo" : "Audio"}
                          </span>
                          <span className="text-[#94A3B8]">·</span>
                          <span className="font-mono-data">
                            {formatTimestamp(report.durationSec)}
                          </span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-semibold">
                        <span className={meta.textClass}>{meta.label}</span>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-data text-sm font-medium text-[#0F172A] whitespace-nowrap">
                        {report.analysis.confidenceScore}/100
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#475569] whitespace-nowrap">
                        {DECISION_LABELS[report.decision]}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#64748B] whitespace-nowrap font-mono-data">
                        {formatDateFr(report.createdAt)}
                      </td>
                      <td
                        className="py-3.5 px-5 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {confirmDeleteId === report.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteReport(report.id);
                                setConfirmDeleteId(null);
                              }}
                              className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              Confirmer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenReport(report)}
                              aria-label="Ouvrir le rapport"
                              className="p-1.5 text-[#475569] hover:text-[#1E3A5F] rounded-md cursor-pointer"
                            >
                              <ArrowUpRight className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(report.id)}
                              aria-label="Supprimer ce dossier"
                              className="p-1.5 text-[#64748B] hover:text-[#B91C1C] rounded-md cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
