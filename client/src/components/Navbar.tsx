import { useState, FormEvent } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Languages, Landmark, LogIn, LogOut, Menu, Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { AppLanguage } from "../types/scheme";

export function Navbar() {
  const { user, userDocuments, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    navigate(trimmed ? `/schemes?q=${encodeURIComponent(trimmed)}` : "/schemes");
    setMobileOpen(false);
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    isActive ? "mast-link mast-link-current" : "mast-link";

  const renderLanguageSelector = (id: string) => (
    <label className="mast-lang rounded" htmlFor={id}>
      <Languages size={15} aria-hidden="true" />
      <select
        id={id}
        aria-label={t.langLabel}
        value={language}
        onChange={(e) => setLanguage(e.target.value as AppLanguage)}
      >
        <option value="en">English</option>
        <option value="hi">हिन्दी (Hindi)</option>
        <option value="mr">मराठी (Marathi)</option>
      </select>
    </label>
  );

  return (
    <header className="civic-mast sticky top-0 z-40">
      <div className="mast-identity mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="mast-brand">
          <span className="mast-symbol" aria-hidden="true">
            <Landmark size={26} strokeWidth={1.6} />
          </span>
          <span>
            <strong className="mast-name">myScheme</strong>
            <span className="mast-caption">{t.nav.brandCaption}</span>
          </span>
        </Link>

        <div className="mast-tools">
          <span className="mast-country">
            <span lang="hi">भारत</span> / {t.nav.indiaLabel.replace("भारत / ", "")}
          </span>
          {renderLanguageSelector("desktop-lang-select")}
          <form onSubmit={handleSearch} className="mast-search" role="search">
            <input
              aria-label={t.nav.searchLabel}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.nav.searchPlaceholder}
            />
            <button type="submit" aria-label={t.nav.searchSubmitLabel}>
              <Search size={18} />
            </button>
          </form>

          {user ? (
            <div className="flex items-center gap-2 text-xs">
              <Link
                to="/my-documents"
                className="font-semibold text-slate-900 hover:underline truncate max-w-[140px]"
                title={user.email}
              >
                {user.fullName || user.email}
              </Link>
              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <LogOut size={14} />
                {t.nav.logout}
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-xs font-bold text-slate-900 hover:bg-slate-100 whitespace-nowrap"
            >
              <LogIn size={14} />
              {t.nav.login}
            </Link>
          )}
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 lg:hidden">
          {renderLanguageSelector("mobile-lang-select")}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="mast-toggle"
            aria-expanded={mobileOpen}
            aria-label={t.nav.toggleMenu}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />} {t.nav.menu}
          </button>
        </div>
      </div>

      <div className="mast-bar hidden lg:block">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-stretch px-4 sm:px-6 lg:px-8">
          <NavLink to="/" end className={linkClass}>
            {t.nav.home}
          </NavLink>
          <NavLink to="/schemes" className={linkClass}>
            {t.nav.allSchemes}
          </NavLink>
          <NavLink to="/benefitstack" className={linkClass}>
            {t.nav.benefitStack}
          </NavLink>
          <NavLink to="/my-documents" className={linkClass}>
            {t.nav.myDocuments}
            {user ? ` (${userDocuments.length})` : ""}
          </NavLink>
          <NavLink to="/chat" className={linkClass}>
            {t.nav.aiAssistant}
          </NavLink>
          <NavLink to="/eligibility" className="mast-eligibility">
            {t.nav.checkEligibility}
          </NavLink>
        </nav>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mast-drawer border-t border-slate-200 px-4 py-4 lg:hidden space-y-3">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              aria-label={t.nav.searchLabel}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.nav.searchMobilePlaceholder}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm"
            />
          </form>
          <nav aria-label="Main navigation" className="flex flex-col">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={linkClass}>
              {t.nav.home}
            </NavLink>
            <NavLink to="/schemes" onClick={() => setMobileOpen(false)} className={linkClass}>
              {t.nav.allSchemesMobile}
            </NavLink>
            <NavLink to="/benefitstack" onClick={() => setMobileOpen(false)} className={linkClass}>
              {t.nav.benefitStackMobile}
            </NavLink>
            <NavLink to="/my-documents" onClick={() => setMobileOpen(false)} className={linkClass}>
              {t.nav.myDocumentsMobile}
              {user ? ` (${userDocuments.length})` : ""}
            </NavLink>
            <NavLink to="/chat" onClick={() => setMobileOpen(false)} className={linkClass}>
              {t.nav.aiAssistantMobile}
            </NavLink>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  void logout();
                  setMobileOpen(false);
                }}
                className="mast-link text-left cursor-pointer"
              >
                {t.nav.logout} ({user.email})
              </button>
            ) : (
              <NavLink to="/login" onClick={() => setMobileOpen(false)} className={linkClass}>
                {t.nav.loginMobile}
              </NavLink>
            )}
            <Link
              to="/eligibility"
              onClick={() => setMobileOpen(false)}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              {t.nav.findForYouMobile}
            </Link>
          </nav>
        </div>
      )}
      <div className="tricolour" aria-hidden="true" />
    </header>
  );
}
