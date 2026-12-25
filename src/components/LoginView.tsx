import { useState } from "react";
import { AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";
import { BrandLogo } from "./BrandLogo";
import { signInWithGoogle } from "../firebase";

const LOGIN_BANNER = "/src/assets/images/forensic_studio_banner_1798043638910.jpg";

const STEPS = [
  {
    num: "01",
    title: "Connexion recruteur",
    desc: "Accès sécurisé à votre espace personnel de vérification.",
  },
  {
    num: "02",
    title: "Sélection du candidat",
    desc: "Choisissez un dossier existant ou créez-en un en quelques secondes.",
  },
  {
    num: "03",
    title: "Import vidéo ou audio",
    desc: "Déposez l’enregistrement reçu du candidat (MP4, WebM, MOV, MP3, WAV).",
  },
  {
    num: "04",
    title: "Analyse multimodale",
    desc: "Inspection du signal acoustique, de la prosodie et de la cohérence visuelle.",
  },
  {
    num: "05",
    title: "Rapport d’indices",
    desc: "Horodatages cliquables, synthèse claire et questions d’entretien en direct.",
  },
];

export function LoginView() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      if (code === "auth/popup-closed-by-user") {
        setError("La fenêtre de connexion a été fermée avant la validation.");
      } else if (code === "auth/popup-blocked") {
        setError(
          "La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les fenêtres surgissantes puis réessayez."
        );
      } else {
        setError(
          "Impossible de vous connecter pour le moment. Veuillez réessayer."
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left editorial brand panel */}
      <section className="relative lg:col-span-7 bg-[#0B1F3A] text-white overflow-hidden flex flex-col justify-between p-8 sm:p-12 lg:p-14">
        {!imgError && (
          <img
            src={LOGIN_BANNER}
            alt="Studio d'analyse audiovisuelle"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-18 mix-blend-luminosity pointer-events-none"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#0B1F3A]/95 via-[#0B1F3A]/88 to-[#132F55]/92 pointer-events-none"
        />

        <div className="relative z-10">
          <BrandLogo inverted size="lg" />
        </div>

        <div className="relative z-10 py-10 lg:py-0 max-w-xl space-y-6">
          <h1
            className="text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight leading-[1.12] text-white"
            style={{ textWrap: "balance" }}
          >
            Sécurisez vos entretiens face aux médias manipulés par IA
          </h1>
          <p className="text-[15px] sm:text-base text-[#CBD5E1] leading-relaxed">
            DeepFake Shield accompagne les équipes de recrutement dans
            l’examen des vidéos et enregistrements vocaux de candidats, avec
            un rapport clair et directement exploitable.
          </p>

          <ol className="pt-4 space-y-3.5 border-t border-white/15">
            {STEPS.map((step) => (
              <li key={step.num} className="flex items-start gap-4">
                <span className="font-mono-data text-xs font-medium text-[#93C5FD] pt-0.5 shrink-0">
                  {step.num}
                </span>
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-white">
                    {step.title}
                  </p>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <p className="relative z-10 text-xs text-[#94A3B8]">
          Plateforme d’aide à la vérification · Les médias ne sont pas conservés côté serveur.
        </p>
      </section>

      {/* Right clean sign-in panel */}
      <section className="lg:col-span-5 flex items-center justify-center p-8 sm:p-12 lg:p-16 bg-[#F6F7F9]">
        <div className="w-full max-w-sm bg-white border border-[#E4E7EC] rounded-2xl p-8 sm:p-9 space-y-7">
          <div className="space-y-2.5">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#EEF2F6] text-[#0B1F3A]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Connexion
            </h2>
            <p className="text-sm text-[#475569] leading-relaxed">
              Connectez-vous à votre espace recruteur pour gérer vos candidats
              et lancer une analyse vidéo ou audio.
            </p>
          </div>

          <div className="space-y-4">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#991B1B] leading-relaxed"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleLogin}
              disabled={loading}
              className="w-full flex items-center justify-center gap-3 rounded-xl bg-[#0B1F3A] px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-[#152E52] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {/* Clean Google G mark */}
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1h-9.18v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              <span>
                {loading
                  ? "Connexion en cours…"
                  : "Se connecter avec Google"}
              </span>
              {!loading && <ArrowRight className="h-4 w-4 ml-auto" />}
            </button>
          </div>

          <div className="pt-5 border-t border-[#E4E7EC] space-y-2 text-xs text-[#64748B] leading-relaxed">
            <p className="font-medium text-[#334155]">
              Confidentialité et maîtrise des données
            </p>
            <p>
              Chaque recruteur accède uniquement à ses propres candidats et
              rapports. Les décisions de recrutement restent sous contrôle
              humain.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
