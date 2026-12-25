import {
  BookOpen,
  FileSearch,
  History,
  LogOut,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export type AppRoute = "analyze" | "candidates" | "history" | "guide";

interface SidebarProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  candidatesCount: number;
  historyCount: number;
  userEmail: string | null;
  userDisplayName: string | null;
  userPhotoUrl: string | null;
  onSignOut: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: AppRoute;
  label: string;
  icon: typeof FileSearch;
}> = [
  { id: "analyze", label: "Nouvelle analyse", icon: FileSearch },
  { id: "candidates", label: "Candidats", icon: Users },
  { id: "history", label: "Rapports", icon: History },
  { id: "guide", label: "Guide", icon: BookOpen },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  candidatesCount,
  historyCount,
  userEmail,
  userDisplayName,
  userPhotoUrl,
  onSignOut,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const handleSelect = (route: AppRoute) => {
    onNavigate(route);
    onCloseMobile();
  };

  const initials = (userDisplayName || userEmail || "R")
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");

  const navContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#E4E7EC]">
      <div>
        <div className="flex h-16 items-center justify-between px-5 border-b border-[#E4E7EC]">
          <button
            type="button"
            onClick={() => handleSelect("analyze")}
            className="cursor-pointer"
          >
            <BrandLogo size="sm" />
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Fermer le menu"
            className="lg:hidden p-1.5 text-[#475569] hover:text-[#0F172A] rounded-md cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="px-3 py-5 space-y-1" aria-label="Navigation principale">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeRoute === id;
            const count =
              id === "candidates"
                ? candidatesCount
                : id === "history"
                ? historyCount
                : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelect(id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#EEF2F6] text-[#0B1F3A]"
                    : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-[#0B1F3A]" : "text-[#64748B]"
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </span>
                {count > 0 && (
                  <span className="font-mono-data text-xs text-[#64748B] ml-2">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-[#E4E7EC] p-4 space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          {userPhotoUrl ? (
            <img
              src={userPhotoUrl}
              alt={userDisplayName || "Recruteur"}
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-full object-cover border border-[#E4E7EC] shrink-0"
            />
          ) : (
            <div className="h-9 w-9 rounded-full bg-[#0B1F3A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#0F172A] truncate">
              {userDisplayName || "Recruteur"}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">
              {userEmail || ""}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 rounded-lg border border-[#E4E7EC] bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Se déconnecter</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0 no-print">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-[#0B1F3A]/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
