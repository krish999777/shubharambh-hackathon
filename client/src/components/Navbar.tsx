import { useState, FormEvent } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Landmark, Menu, Search, X } from "lucide-react";

export function Navbar() {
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

  return (
    <header className="civic-mast sticky top-0 z-40">
      <div className="mast-identity mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" className="mast-brand">
          <span className="mast-symbol" aria-hidden="true">
            <Landmark size={26} strokeWidth={1.6} />
          </span>
          <span>
            <strong className="mast-name">myScheme</strong>
            <span className="mast-caption">Independent welfare directory</span>
          </span>
        </Link>
        <div className="mast-tools">
          <span className="mast-country"><span lang="hi">भारत</span> / India</span>
          <form onSubmit={handleSearch} className="mast-search" role="search">
            <input
              aria-label="Search schemes"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search schemes…"
            />
            <button type="submit" aria-label="Submit scheme search"><Search size={18} /></button>
          </form>
        </div>
        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="mast-toggle lg:hidden"
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X size={18} /> : <Menu size={18} />} Menu
        </button>
      </div>

      <div className="mast-bar hidden lg:block">
        <nav aria-label="Main navigation" className="mx-auto flex max-w-7xl items-stretch px-4 sm:px-6 lg:px-8">
          <NavLink to="/" end className={linkClass}>Home</NavLink>
          <NavLink to="/schemes" className={linkClass}>All schemes</NavLink>
          <NavLink to="/digilocker" className={linkClass}>DigiLocker</NavLink>
          <NavLink to="/chat" className={linkClass}>AI assistant</NavLink>
          <NavLink to="/eligibility" className="mast-eligibility">Check eligibility</NavLink>
        </nav>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="mast-drawer border-t border-slate-200 px-4 py-4 lg:hidden space-y-3">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              aria-label="Search schemes"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search government schemes..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm"
            />
          </form>
          <nav aria-label="Main navigation" className="flex flex-col">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/schemes" onClick={() => setMobileOpen(false)} className={linkClass}>
              All Schemes Directory
            </NavLink>
            <NavLink to="/digilocker" onClick={() => setMobileOpen(false)} className={linkClass}>
              DigiLocker Auto-Fill
            </NavLink>
            <NavLink to="/chat" onClick={() => setMobileOpen(false)} className={linkClass}>
              AI Assistant (No Login)
            </NavLink>
            <Link
              to="/eligibility"
              onClick={() => setMobileOpen(false)}
              className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Find Schemes For You
            </Link>
          </nav>
        </div>
      )}
      <div className="tricolour" aria-hidden="true" />
    </header>
  );
}
