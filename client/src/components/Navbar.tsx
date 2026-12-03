import { useState, FormEvent } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Landmark, Menu, Search, Sparkles, X } from "lucide-react";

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
    `text-sm font-medium transition-colors px-3 py-2 rounded-lg ${
      isActive
        ? "bg-emerald-50 text-emerald-800 font-semibold"
        : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      {/* Subtle tricolor civic accent strip */}
      <div className="h-1 w-full bg-gradient-to-r from-[#FF9933] via-slate-200 to-[#138808]" />

      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              my<span className="text-emerald-600">Scheme</span>
            </span>
            <p className="text-[11px] font-medium text-slate-500">
              Citizen Welfare Directory
            </p>
          </div>
        </Link>

        {/* Quick inline search */}
        <form
          onSubmit={handleSearch}
          className="hidden md:flex flex-1 max-w-md items-center relative"
        >
          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search schemes (e.g. PM Kisan, Scholarship, Housing)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </form>

        {/* Desktop nav */}
        <nav className="hidden md:flex items-center gap-1.5">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/schemes" className={linkClass}>
            All Schemes
          </NavLink>
          <NavLink to="/benefitstack" className={linkClass}>
            BenefitStack
          </NavLink>
          <NavLink to="/digilocker" className={linkClass}>
            DigiLocker
          </NavLink>
          <NavLink to="/chat" className={linkClass}>
            AI Chat
          </NavLink>
          <Link
            to="/eligibility"
            className="ml-1 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Sparkles className="h-4 w-4" />
            Find Schemes
          </Link>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="md:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden space-y-3">
          <form onSubmit={handleSearch} className="relative flex items-center">
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search government schemes..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-4 text-sm"
            />
          </form>
          <div className="flex flex-col gap-1">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={linkClass}>
              Home
            </NavLink>
            <NavLink to="/schemes" onClick={() => setMobileOpen(false)} className={linkClass}>
              All Schemes Directory
            </NavLink>
            <NavLink to="/benefitstack" onClick={() => setMobileOpen(false)} className={linkClass}>
              BenefitStack Optimiser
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
              <Sparkles className="h-4 w-4" />
              Find Schemes For You
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
