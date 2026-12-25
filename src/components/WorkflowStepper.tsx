import { Check } from "lucide-react";

export type WorkflowStepNumber = 2 | 3 | 4 | 5;

interface WorkflowStepperProps {
  currentStep: WorkflowStepNumber;
  hasCandidate: boolean;
  hasReport: boolean;
  isAnalyzing: boolean;
  onJumpToStep: (step: 2 | 3 | 5) => void;
}

const WORKFLOW_STEPS: Array<{ num: 1 | 2 | 3 | 4 | 5; label: string }> = [
  { num: 1, label: "Connexion" },
  { num: 2, label: "Candidat" },
  { num: 3, label: "Import média" },
  { num: 4, label: "Analyse" },
  { num: 5, label: "Rapport" },
];

export function WorkflowStepper({
  currentStep,
  hasCandidate,
  hasReport,
  isAnalyzing,
  onJumpToStep,
}: WorkflowStepperProps) {
  return (
    <nav
      aria-label="Étapes du parcours d'analyse"
      className="bg-white border border-[#E4E7EC] rounded-xl px-4 sm:px-6 py-3.5 no-print"
    >
      <ol className="flex items-center justify-between gap-2 overflow-x-auto">
        {WORKFLOW_STEPS.map((step, index) => {
          const isCompleted = step.num < currentStep;
          const isCurrent = step.num === currentStep;
          const canClick =
            !isAnalyzing &&
            ((step.num === 2) ||
              (step.num === 3 && hasCandidate) ||
              (step.num === 5 && hasReport));

          return (
            <li
              key={step.num}
              className="flex items-center flex-1 last:flex-none min-w-0"
            >
              <button
                type="button"
                disabled={!canClick}
                onClick={() => {
                  if (step.num === 2 || step.num === 3 || step.num === 5) {
                    onJumpToStep(step.num);
                  }
                }}
                className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  canClick ? "cursor-pointer" : "cursor-default"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-mono-data font-semibold transition-colors ${
                    isCompleted
                      ? "bg-[#0B1F3A] text-white"
                      : isCurrent
                      ? "bg-[#0B1F3A] text-white ring-4 ring-[#0B1F3A]/10"
                      : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    step.num
                  )}
                </span>
                <span
                  className={`text-xs sm:text-sm font-medium ${
                    isCurrent
                      ? "text-[#0B1F3A] font-semibold"
                      : isCompleted
                      ? "text-[#334155]"
                      : "text-[#94A3B8]"
                  }`}
                >
                  {step.label}
                </span>
              </button>

              {index < WORKFLOW_STEPS.length - 1 && (
                <div
                  aria-hidden="true"
                  className={`mx-2 sm:mx-4 h-px flex-1 min-w-[16px] transition-colors ${
                    step.num < currentStep ? "bg-[#0B1F3A]" : "bg-[#E4E7EC]"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
