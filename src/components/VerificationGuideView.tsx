import { useState } from "react";
import { ArrowRight } from "lucide-react";

interface VerificationGuideViewProps {
  onStartAnalysis: () => void;
}

const BANNER_IMG = "/src/assets/images/forensic_studio_banner_1798043638910.jpg";
const STUDIO_IMG = "/src/assets/images/video_lighting_study_1798043640560.jpg";

export function VerificationGuideView({
  onStartAnalysis,
}: VerificationGuideViewProps) {
  const [bannerError, setBannerError] = useState(false);
  const [studioError, setStudioError] = useState(false);

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-10">
      {/* Editorial Header Banner */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="lg:col-span-6 p-7 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-3">
            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F172A]"
              style={{ textWrap: "balance" }}
            >
              Guide de vérification des médias candidats
            </h1>
            <p className="text-[15px] text-[#475569] leading-relaxed">
              Repérez avec méthode les signaux pouvant indiquer un clonage
              vocal, une synchronisation labiale artificielle ou un échange de
              visage, tout en évitant les faux positifs liés au matériel.
            </p>
          </div>
          <div>
            <button
              type="button"
              onClick={onStartAnalysis}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Analyser un fichier</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="lg:col-span-6 min-h-[220px] bg-[#E2E8F0] overflow-hidden">
          {!bannerError ? (
            <img
              src={BANNER_IMG}
              alt="Console d’analyse audiovisuelle dans un studio lumineux"
              referrerPolicy="no-referrer"
              onError={() => setBannerError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0] text-sm text-[#475569] p-6">
              Inspection audiovisuelle
            </div>
          )}
        </div>
      </section>

      {/* Video & Audio Checklists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A] pb-2 border-b border-[#E5E7EB]">
            01. Indices visuels à observer
          </h2>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Synchronisation labiale et dentition
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Surveillez les consonnes occlusives (P, B, M) et les sourires
                ouverts : une image générée présente parfois une bouche floue ou
                un léger retard par rapport au son.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Contours du visage et accessoires
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Un scintillement entre les joues, les oreilles, les lunettes ou
                la barbe lors des mouvements de tête rapides constitue un point
                à contrôler.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Clignements et reflets oculaires
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Des yeux très fixes pendant une longue séquence ou des reflets
                de lumière incohérents avec la fenêtre visible peuvent mériter
                une vérification.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Mouvements de profil et mains devant le visage
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Les superpositions vidéo peinent souvent lorsque le candidat
                tourne franchement la tête ou passe une main devant le menton.
              </dd>
            </div>
          </dl>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A] pb-2 border-b border-[#E5E7EB]">
            02. Indices sonores à écouter
          </h2>
          <dl className="space-y-4 text-sm">
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Prosodie et rythme trop uniformes
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Une voix clonée manque parfois de micro-hésitations naturelles,
                de variations d’émotion ou d’accélérations spontanées.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Silence numérique absolu entre les phrases
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Les pistes synthétiques alternent fréquemment parole et silence
                total sans léger souffle ambiant ni respiration audible.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Ruptures du bruit de fond
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Un changement brutal d’acoustique de pièce ou de réverbération
                peut trahir un montage ou l’insertion de phrases générées.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#0F172A]">
                Coupure haute fréquence
              </dt>
              <dd className="mt-1 text-[#475569] leading-relaxed">
                Certains moteurs vocaux coupent nettement l’énergie au-dessus de
                6 kHz. Attention : un micro Bluetooth ou téléphonique peut
                produire le même effet.
              </dd>
            </div>
          </dl>
        </section>
      </div>

      {/* Live verification protocol with secondary editorial photo */}
      <section className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 min-h-[220px] bg-[#E2E8F0] overflow-hidden">
          {!studioError ? (
            <img
              src={STUDIO_IMG}
              alt="Salle d’entretien moderne avec éclairage naturel et microphone de bureau"
              referrerPolicy="no-referrer"
              onError={() => setStudioError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F1F5F9] to-[#E2E8F0] text-sm text-[#475569] p-6">
              Entretien de vérification en direct
            </div>
          )}
        </div>
        <div className="lg:col-span-7 p-7 sm:p-8 space-y-4">
          <h2 className="text-lg font-semibold text-[#0F172A]">
            03. Bonnes pratiques en cas de doute
          </h2>
          <p className="text-sm text-[#475569] leading-relaxed">
            Aucun outil automatisé ne peut certifier à 100 % qu’une vidéo ou un
            audio est généré par IA. Une mauvaise webcam, un flou d’arrière-plan
            ou une compression réseau peuvent créer des faux positifs.
          </p>
          <ul className="space-y-2 text-sm text-[#334155]">
            <li>
              1. Ne refusez jamais un candidat uniquement sur la base d’un
              indice automatique.
            </li>
            <li>
              2. Proposez un court échange vidéo en direct (15 minutes) avec une
              question ouverte sur un projet concret de son CV.
            </li>
            <li>
              3. Demandez des précisions spontanées (choix techniques,
              contraintes vécues, exemples chiffrés) qui vérifient rapidement la
              maîtrise réelle.
            </li>
            <li>
              4. Documentez vos observations factuelles dans le dossier en
              restant neutre et respectueux.
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
