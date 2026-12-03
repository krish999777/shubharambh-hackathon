import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  ExternalLink,
  Search,
  Sparkles,
} from "lucide-react";
import { fetchFacets } from "../api/client";
import { FacetsResponse } from "../types/scheme";
import { getCategoryStyle } from "../utils/categoryMeta";

const POPULAR_TAGS = [
  "PM-KISAN",
  "Scholarship",
  "Housing",
  "Women Entrepreneur",
  "Pension",
  "Disability",
  "MSME Loan",
];

export function HomePage() {
  const [facets, setFacets] = useState<FacetsResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showAllStates, setShowAllStates] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchFacets()
      .then(setFacets)
      .catch((err) => console.error("Failed to load facets:", err));
  }, []);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/schemes?q=${encodeURIComponent(q)}` : "/schemes");
  };

  const visibleStates = showAllStates
    ? facets?.states ?? []
    : (facets?.states ?? []).slice(0, 12);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white">
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#34d399_1px,transparent_1px)] [background-size:24px_24px]" />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-22">
          <div className="mx-auto max-w-3xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-800/60 px-3.5 py-1 text-xs font-semibold text-emerald-100">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
              Unified Central &amp; State Government Schemes Directory
            </span>

            <h1 className="mt-5 text-3xl font-extrabold tracking-tight sm:text-5xl">
              Discover Government Schemes{" "}
              <span className="text-emerald-300">Built for You</span>
            </h1>

            <p className="mt-4 text-base text-emerald-100/90 sm:text-lg">
              Search {facets ? facets.totals.all.toLocaleString() : "4,600+"} verified Central
              and State/UT welfare schemes, filter by category or location, or answer a few
              quick questions to check your exact eligibility.
            </p>

            {/* Universal Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="mt-8 flex flex-col sm:flex-row items-stretch gap-2.5 rounded-2xl bg-white p-2 shadow-xl"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="pointer-events-none absolute left-3.5 h-5 w-5 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Enter scheme name, benefit, or keyword (e.g. Scholarship, Farmer)..."
                  className="w-full rounded-xl bg-transparent py-3 pl-11 pr-4 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700 cursor-pointer"
              >
                Search Schemes
              </button>
            </form>

            {/* Quick Search Chips */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
              <span className="text-emerald-200/80 font-medium">Popular:</span>
              {POPULAR_TAGS.map((tag) => (
                <Link
                  key={tag}
                  to={`/schemes?q=${encodeURIComponent(tag)}`}
                  className="rounded-full bg-white/10 px-3 py-1 font-medium text-white hover:bg-white/20 transition"
                >
                  {tag}
                </Link>
              ))}
            </div>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/eligibility"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-300"
              >
                <Sparkles className="h-4 w-4" />
                Find Schemes (Form)
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/chat"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-emerald-400"
              >
                Ask AI Assistant (No Login)
              </Link>
              <Link
                to="/digilocker"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                DigiLocker Auto-Fill
              </Link>
              <Link
                to="/schemes"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Browse Directory
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Live Metrics Strip */}
      <section className="mx-auto -mt-8 max-w-6xl px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-md sm:grid-cols-4 sm:gap-6">
          <div className="text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700">
              {facets ? facets.totals.all.toLocaleString() : "—"}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Total Schemes
            </p>
          </div>
          <div className="text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-indigo-700">
              {facets ? facets.totals.central.toLocaleString() : "—"}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Central Schemes
            </p>
          </div>
          <div className="text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-amber-600">
              {facets ? facets.totals.state.toLocaleString() : "—"}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              State / UT Schemes
            </p>
          </div>
          <div className="text-center">
            <p className="text-2xl sm:text-3xl font-extrabold text-slate-800">
              {facets ? facets.totals.statesCovered : "—"}
            </p>
            <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              States &amp; UTs Covered
            </p>
          </div>
        </div>
      </section>

      {/* Categories Grid */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Find Schemes Based on Categories
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore welfare benefits across all {facets?.categories.length ?? 15} major
              public sectors.
            </p>
          </div>
          <Link
            to="/schemes"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
          >
            View all schemes <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
          {(facets?.categories ?? []).map((cat) => {
            const style = getCategoryStyle(cat.value);
            const Icon = style.icon;
            return (
              <Link
                key={cat.value}
                to={`/schemes?category=${encodeURIComponent(cat.value)}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${style.bg} ${style.text}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                    {cat.count}
                  </span>
                </div>
                <h3 className="mt-4 text-sm font-bold text-slate-900 group-hover:text-emerald-700">
                  {cat.value}
                </h3>
              </Link>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-extrabold text-slate-900">
              Simple Steps to Find Your Eligible Schemes
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              No login required. Browse the directory directly or use our deterministic
              eligibility questionnaire.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <ClipboardCheck className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                1. Enter Your Details
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Provide your age, gender, state, social category, residence type, and
                annual family income in our guided form.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-600 text-white">
                <Compass className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                2. Filter &amp; Match Instantly
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Our PostgreSQL eligibility engine matches you against Central &amp; State
                rules and shows why each scheme qualifies.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-500 text-slate-950">
                <ExternalLink className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                3. Review Docs &amp; Apply
              </h3>
              <p className="mt-2 text-sm text-slate-600">
                Inspect benefits, checklists of required documents, and step-by-step
                instructions, then jump to the official application portal.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Browse by State / UT */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-extrabold text-slate-900">
              Explore Schemes by State / UT
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select your state or union territory to inspect dedicated regional schemes.
            </p>
          </div>
          {(facets?.states.length ?? 0) > 12 && (
            <button
              type="button"
              onClick={() => setShowAllStates((prev) => !prev)}
              className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 cursor-pointer"
            >
              {showAllStates ? "Show fewer" : `Show all ${facets?.states.length} States/UTs`}
            </button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {visibleStates.map((st) => (
            <Link
              key={st.value}
              to={`/schemes?state=${encodeURIComponent(st.value)}&includeCentral=false`}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 transition hover:border-emerald-400 hover:bg-emerald-50/50"
            >
              <span className="truncate pr-2">{st.value}</span>
              <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-600">
                {st.count}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
