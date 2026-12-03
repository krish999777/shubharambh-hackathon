import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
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
      <section className="directory-hero">
        <div className="hero-layout mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div>
            <p className="hero-kicker">Central and State welfare directory</p>
            <h1>Government schemes<br /><em>for you.</em></h1>
            <p className="hero-intro">
              Explore {facets ? facets.totals.all.toLocaleString() : "4,600+"} welfare schemes
              across India. Check your eligibility and find out how to apply.
            </p>
            {/* Primary CTAs */}
            <div className="hero-actions">
              <Link
                to="/eligibility"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-amber-300"
              >
                <Sparkles className="h-4 w-4" />
                Check eligibility
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/chat"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg transition hover:bg-emerald-400"
              >
                Ask the assistant
              </Link>
              <Link
                to="/digilocker"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                DigiLocker auto-fill
              </Link>
              <Link
                to="/schemes"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                Browse directory
              </Link>
            </div>
          </div>
          <img className="hero-art" src="/tricolour.svg" alt="" />
          <div className="hero-search">
            <label htmlFor="home-scheme-search">Search the directory</label>
            {/* Universal Search Bar */}
            <form
              onSubmit={handleHeroSearch}
              className="flex flex-col gap-3"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="pointer-events-none absolute left-3.5 h-5 w-5 text-slate-400" />
                <input
                  id="home-scheme-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Scheme name, benefit or keyword"
                  className="w-full rounded-xl border border-slate-300 bg-white py-3 pl-11 pr-4 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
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
            <div className="popular-searches mt-4 flex flex-wrap items-center gap-2 text-xs">
              <span className="w-full text-sm font-semibold">Popular searches</span>
              {POPULAR_TAGS.map((tag) => (
                <Link
                  key={tag}
                  to={`/schemes?q=${encodeURIComponent(tag)}`}
                  className="search-tag"
                >
                  {tag}
                </Link>
              ))}
            </div>

          </div>
        </div>
      </section>

      {/* Live Metrics Strip */}
      <section className="metrics mx-auto mt-6 max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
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
              Browse by category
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
              How to find your scheme
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Browse the directory or answer a few questions to check your eligibility.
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
                See which Central and State schemes match your details and why.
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
