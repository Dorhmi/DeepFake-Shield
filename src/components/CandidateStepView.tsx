import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  CANDIDATE_STATUS_META,
  VERDICT_META,
  type Candidate,
  type StoredMediaReport,
} from "../types";
import { formatDateFr } from "../utils/mediaAnalysis";

interface CandidateStepViewProps {
  candidates: Candidate[];
  reports: StoredMediaReport[];
  selectedCandidateId: string | null;
  loading: boolean;
  mode: "step" | "directory";
  onSelectCandidate: (candidate: Candidate, proceedToUpload: boolean) => void;
  onCreateCandidate: (input: {
    fullName: string;
    roleTitle: string;
    email: string;
    notes: string;
  }) => Promise<Candidate>;
  onDeleteCandidate: (candidateId: string) => Promise<void>;
  onOpenReport: (report: StoredMediaReport) => void;
}

export function CandidateStepView({
  candidates,
  reports,
  selectedCandidateId,
  loading,
  mode,
  onSelectCandidate,
  onCreateCandidate,
  onDeleteCandidate,
  onOpenReport,
}: CandidateStepViewProps) {
  const [query, setQuery] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [fullName, setFullName] = useState("");
  const [roleTitle, setRoleTitle] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const reportMap = useMemo(() => {
    const map = new Map<string, StoredMediaReport[]>();
    for (const r of reports) {
      const list = map.get(r.candidateId) || [];
      list.push(r);
      map.set(r.candidateId, list);
    }
    return map;
  }, [reports]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates;
    return candidates.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.roleTitle.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [candidates, query]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (fullName.trim().length < 2) {
      setFormError("Veuillez saisir le nom complet du candidat (min. 2 caractères).");
      return;
    }
    if (!roleTitle.trim()) {
      setFormError("Veuillez indiquer le poste visé.");
      return;
    }
    setSubmitting(true);
    try {
      const created = await onCreateCandidate({
        fullName: fullName.trim(),
        roleTitle: roleTitle.trim(),
        email: email.trim(),
        notes: notes.trim(),
      });
      setFullName("");
      setRoleTitle("");
      setEmail("");
      setNotes("");
      setShowCreateForm(false);
      if (mode === "step") {
        onSelectCandidate(created, true);
      }
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Impossible d’enregistrer ce candidat."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1
            className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]"
            style={{ textWrap: "balance" }}
          >
            {mode === "step"
              ? "Sélectionnez un candidat"
              : "Portefeuille de candidats"}
          </h1>
          <p className="text-sm text-[#475569]">
            {mode === "step"
              ? "Choisissez le dossier auquel rattacher la vidéo ou l’audio reçu, ou ajoutez un nouveau candidat."
              : "Consultez vos dossiers candidats, leurs statuts et l’ensemble de leurs rapports d’analyse."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm(true);
            setFormError(null);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#152E52] transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>Nouveau candidat</span>
        </button>
      </div>

      {/* Inline create modal */}
      {showCreateForm && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1F3A]/45 flex items-center justify-center p-4"
          onClick={() => setShowCreateForm(false)}
        >
          <div
            className="w-full max-w-lg bg-white border border-[#E4E7EC] rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#EEF2F6] text-[#0B1F3A]">
                  <UserPlus className="h-4 w-4" />
                </span>
                <h2 className="text-lg font-semibold text-[#0F172A]">
                  Ajouter un candidat
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateForm(false)}
                aria-label="Fermer"
                className="p-1.5 text-[#64748B] hover:text-[#0F172A] rounded-md cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="cand-fullname"
                    className="block text-xs font-medium text-[#334155]"
                  >
                    Nom complet *
                  </label>
                  <input
                    id="cand-fullname"
                    type="text"
                    required
                    maxLength={120}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ex. Salma El Idrissi"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cand-role"
                    className="block text-xs font-medium text-[#334155]"
                  >
                    Poste visé *
                  </label>
                  <input
                    id="cand-role"
                    type="text"
                    required
                    maxLength={120}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    placeholder="Ex. Développeuse Full-Stack"
                    className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cand-email"
                  className="block text-xs font-medium text-[#334155]"
                >
                  Email (optionnel)
                </label>
                <input
                  id="cand-email"
                  type="email"
                  maxLength={160}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Ex. salma@exemple.fr"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="cand-notes"
                  className="block text-xs font-medium text-[#334155]"
                >
                  Notes internes (optionnel)
                </label>
                <textarea
                  id="cand-notes"
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Source de la candidature, date d’entretien prévue…"
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none resize-none"
                />
              </div>

              {formError && (
                <p className="text-xs text-[#B91C1C]" role="alert">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-lg border border-[#CBD5E1] bg-white px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-medium text-white hover:bg-[#152E52] disabled:opacity-60 cursor-pointer"
                >
                  <span>
                    {submitting
                      ? "Enregistrement…"
                      : mode === "step"
                      ? "Créer et continuer"
                      : "Ajouter le candidat"}
                  </span>
                  {!submitting && <ArrowRight className="h-4 w-4" />}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Search bar */}
      {candidates.length > 0 && (
        <div className="relative max-w-md">
          <Search className="h-4 w-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Rechercher par nom, poste ou email…"
            className="w-full rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B1F3A] focus:outline-none"
          />
        </div>
      )}

      {/* Loading skeleton */}
      {loading ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl divide-y divide-[#E4E7EC]">
          {[1, 2, 3].map((i) => (
            <div key={i} className="px-6 py-4 flex items-center justify-between animate-pulse">
              <div className="space-y-2">
                <div className="h-4 w-44 rounded bg-[#E2E8F0]" />
                <div className="h-3 w-32 rounded bg-[#F1F5F9]" />
              </div>
              <div className="h-8 w-28 rounded-lg bg-[#F1F5F9]" />
            </div>
          ))}
        </div>
      ) : candidates.length === 0 ? (
        <div className="bg-white border border-[#E4E7EC] rounded-xl px-8 py-14 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF2F6] text-[#0B1F3A]">
            <Users className="h-5 w-5" />
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-[#0F172A]">
              Créez votre premier dossier candidat
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Avant d’importer une vidéo ou un audio, ajoutez le candidat
              concerné pour centraliser ses résultats et ses décisions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#152E52] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Ajouter un candidat</span>
          </button>
        </div>
      ) : (
        <div className="bg-white border border-[#E4E7EC] rounded-xl overflow-hidden">
          <div className="divide-y divide-[#E4E7EC]">
            {filtered.length === 0 ? (
              <div className="py-10 px-6 text-center text-sm text-[#64748B]">
                Aucun candidat ne correspond à cette recherche.
              </div>
            ) : (
              filtered.map((candidate) => {
                const isSelected = selectedCandidateId === candidate.id;
                const candReports = reportMap.get(candidate.id) || [];
                const latestReport = candReports[0] || null;
                const statusMeta = CANDIDATE_STATUS_META[candidate.status];
                const initials = candidate.fullName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((p) => p[0]?.toUpperCase() || "")
                  .join("");

                return (
                  <div
                    key={candidate.id}
                    onClick={() => onSelectCandidate(candidate, true)}
                    className={`px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors cursor-pointer ${
                      isSelected ? "bg-[#F1F5F9]" : "hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                          isSelected
                            ? "bg-[#0B1F3A] text-white"
                            : "bg-[#EEF2F6] text-[#0B1F3A]"
                        }`}
                      >
                        {isSelected ? <Check className="h-4 w-4" /> : initials}
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          {candidate.fullName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#64748B]">
                          <span className="truncate">{candidate.roleTitle}</span>
                          {candidate.email && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{candidate.email}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span className={`font-medium ${statusMeta.textClass}`}>
                            {statusMeta.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-3 sm:shrink-0 pl-13 sm:pl-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {latestReport ? (
                        <button
                          type="button"
                          onClick={() => onOpenReport(latestReport)}
                          className="text-left text-xs hover:underline cursor-pointer"
                        >
                          <span
                            className={`font-semibold ${
                              VERDICT_META[latestReport.analysis.verdict].textClass
                            }`}
                          >
                            {VERDICT_META[latestReport.analysis.verdict].label}
                          </span>
                          <span className="text-[#94A3B8] mx-1.5">·</span>
                          <span className="font-mono-data text-[#475569]">
                            {candReports.length} rapport
                            {candReports.length > 1 ? "s" : ""}
                          </span>
                        </button>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">
                          Ajouté le {formatDateFr(candidate.createdAt)}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectCandidate(candidate, true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#0B1F3A] hover:border-[#0B1F3A] hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>
                          {mode === "step" ? "Sélectionner" : "Analyser un média"}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>

                      {mode === "directory" && (
                        confirmDeleteId === candidate.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteCandidate(candidate.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-medium text-[#B91C1C] hover:underline cursor-pointer"
                            >
                              Supprimer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(candidate.id)}
                            aria-label="Supprimer ce candidat"
                            className="p-1.5 text-[#94A3B8] hover:text-[#B91C1C] rounded-md cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
