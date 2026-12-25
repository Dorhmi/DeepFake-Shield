import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Une erreur inattendue est survenue.",
    };
  }

  componentDidCatch(error: Error) {
    console.error("UI ErrorBoundary:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#FEF2F2] text-[#B91C1C]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="text-lg font-semibold text-[#0F172A]">
              Une erreur est survenue
            </h1>
            <p className="text-sm text-[#64748B] leading-relaxed">
              L’interface a rencontré un incident temporaire. Rechargez la page
              pour reprendre votre session en toute sécurité.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#1E293B] cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Recharger la page</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
