import { FormEvent, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Filter, Search, X } from "lucide-react";
import { fetchFacets, fetchSchemes } from "../api/client";
import { FilterSidebar } from "../components/FilterSidebar";
import { Pagination } from "../components/Pagination";
import { SchemeCard } from "../components/SchemeCard";
import {
  FacetsResponse,
  SchemeListParams,
  SchemeListResponse,
} from "../types/scheme";

function parseFiltersFromSearchParams(sp: URLSearchParams): SchemeListParams {
  const pageNum = Number.parseInt(sp.get("page") ?? "1", 10);
  const sortRaw = sp.get("sort");
  const sort =
    sortRaw === "name_asc" || sortRaw === "name_desc" || sortRaw === "relevance"
      ? sortRaw
      : "relevance";

  return {
    q: sp.get("q") || undefined,
    level: sp.get("level") || undefined,
    state: sp.get("state") || undefined,
    includeCentral: sp.get("includeCentral") === "true",
    category: sp.getAll("category").filter(Boolean),
    ministry: sp.get("ministry") || undefined,
    gender: sp.get("gender") || undefined,
    caste: sp.get("caste") || undefined,
    residence: sp.get("residence") || undefined,
    applicationMode: sp.get("applicationMode") || undefined,
    benefitType: sp.get("benefitType") || undefined,
    occupation: sp.get("occupation") || undefined,
    disability: sp.get("disability") === "true" ? true : undefined,
    bpl: sp.get("bpl") === "true" ? true : undefined,
    student: sp.get("student") === "true" ? true : undefined,
    sort,
    page: Number.isFinite(pageNum) && pageNum >= 1 ? pageNum : 1,
    limit: 12,
  };
}

function buildSearchParamsFromFilters(f: SchemeListParams): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.q) sp.set("q", f.q);
  if (f.level) sp.set("level", f.level);
  if (f.state) {
    sp.set("state", f.state);
    if (f.includeCentral) sp.set("includeCentral", "true");
  }
  if (f.category && f.category.length > 0) {
    for (const c of f.category) sp.append("category", c);
  }
  if (f.ministry) sp.set("ministry", f.ministry);
  if (f.gender) sp.set("gender", f.gender);
  if (f.caste) sp.set("caste", f.caste);
  if (f.residence) sp.set("residence", f.residence);
  if (f.applicationMode) sp.set("applicationMode", f.applicationMode);
  if (f.benefitType) sp.set("benefitType", f.benefitType);
  if (f.occupation) sp.set("occupation", f.occupation);
  if (f.disability) sp.set("disability", "true");
  if (f.bpl) sp.set("bpl", "true");
  if (f.student) sp.set("student", "true");
  if (f.sort && f.sort !== "relevance") sp.set("sort", f.sort);
  if (f.page && f.page > 1) sp.set("page", String(f.page));
  return sp;
}

export function SchemesDirectoryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(
    () => parseFiltersFromSearchParams(searchParams),
    [searchParams]
  );

  const [searchInput, setSearchInput] = useState(filters.q ?? "");
  const [facets, setFacets] = useState<FacetsResponse | null>(null);
  const [results, setResults] = useState<SchemeListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setSearchInput(filters.q ?? "");
  }, [filters.q]);

  useEffect(() => {
    fetchFacets()
      .then(setFacets)
      .catch((err) => console.error("Failed to fetch facets:", err));
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchSchemes(filters)
      .then((data) => {
        if (!cancelled) {
          setResults(data);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load schemes");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filters]);

  const updateFilters = (patch: Partial<SchemeListParams>) => {
    const merged: SchemeListParams = { ...filters, ...patch };
    setSearchParams(buildSearchParamsFromFilters(merged));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearchParams(new URLSearchParams());
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    updateFilters({ q: searchInput.trim() || undefined, page: 1 });
  };

  const activeChips: Array<{ label: string; onClear: () => void }> = [];
  if (filters.q) {
    activeChips.push({
      label: `Search: "${filters.q}"`,
      onClear: () => updateFilters({ q: undefined, page: 1 }),
    });
  }
  if (filters.level) {
    activeChips.push({
      label: `Level: ${filters.level}`,
      onClear: () => updateFilters({ level: undefined, page: 1 }),
    });
  }
  if (filters.state) {
    activeChips.push({
      label: `State: ${filters.state}`,
      onClear: () => updateFilters({ state: undefined, page: 1 }),
    });
  }
  for (const cat of filters.category ?? []) {
    activeChips.push({
      label: cat,
      onClear: () =>
        updateFilters({
          category: (filters.category ?? []).filter((c) => c !== cat),
          page: 1,
        }),
    });
  }
  if (filters.ministry) {
    activeChips.push({
      label: `Ministry: ${filters.ministry}`,
      onClear: () => updateFilters({ ministry: undefined, page: 1 }),
    });
  }
  if (filters.gender) {
    activeChips.push({
      label: `Gender: ${filters.gender}`,
      onClear: () => updateFilters({ gender: undefined, page: 1 }),
    });
  }
  if (filters.caste) {
    activeChips.push({
      label: `Category: ${filters.caste}`,
      onClear: () => updateFilters({ caste: undefined, page: 1 }),
    });
  }
  if (filters.residence) {
    activeChips.push({
      label: `Residence: ${filters.residence}`,
      onClear: () => updateFilters({ residence: undefined, page: 1 }),
    });
  }
  if (filters.applicationMode) {
    activeChips.push({
      label: `Mode: ${filters.applicationMode}`,
      onClear: () => updateFilters({ applicationMode: undefined, page: 1 }),
    });
  }
  if (filters.benefitType) {
    activeChips.push({
      label: `Benefit: ${filters.benefitType}`,
      onClear: () => updateFilters({ benefitType: undefined, page: 1 }),
    });
  }
  if (filters.occupation) {
    activeChips.push({
      label: `Group: ${filters.occupation}`,
      onClear: () => updateFilters({ occupation: undefined, page: 1 }),
    });
  }
  if (filters.disability) {
    activeChips.push({
      label: "Differently Abled",
      onClear: () => updateFilters({ disability: undefined, page: 1 }),
    });
  }
  if (filters.bpl) {
    activeChips.push({
      label: "BPL",
      onClear: () => updateFilters({ bpl: undefined, page: 1 }),
    });
  }
  if (filters.student) {
    activeChips.push({
      label: "Student Focus",
      onClear: () => updateFilters({ student: undefined, page: 1 }),
    });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          Government Schemes Directory
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Search and filter across Central and State/UT schemes.
        </p>
      </div>

      {/* Top Search & Sort Bar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <form onSubmit={handleSearchSubmit} className="relative flex flex-1 items-center gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              aria-label="Search the directory"
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by scheme title, benefit, keyword, ministry..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex items-center justify-between sm:justify-end gap-2">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-700"
          >
            <Filter className="h-4 w-4" />
            Filters {activeChips.length > 0 ? `(${activeChips.length})` : ""}
          </button>

          <select
            value={filters.sort ?? "relevance"}
            onChange={(e) =>
              updateFilters({
                sort: e.target.value as SchemeListParams["sort"],
                page: 1,
              })
            }
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-slate-700"
            aria-label="Sort schemes"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="name_asc">Sort: Name (A–Z)</option>
            <option value="name_desc">Sort: Name (Z–A)</option>
          </select>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Desktop Sidebar */}
        <div className="hidden lg:block lg:col-span-4 xl:col-span-3">
          <div className="sticky top-24">
            <FilterSidebar
              facets={facets}
              filters={filters}
              onChange={updateFilters}
              onReset={resetFilters}
            />
          </div>
        </div>

        {/* Results Column */}
        <div className="lg:col-span-8 xl:col-span-9">
          {/* Active Chips + Count */}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-600">
              {loading ? (
                "Searching schemes..."
              ) : (
                <>
                  Found{" "}
                  <span className="font-bold text-slate-900">
                    {(results?.total ?? 0).toLocaleString()}
                  </span>{" "}
                  matching schemes
                </>
              )}
            </p>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={chip.onClear}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200 hover:bg-emerald-100 cursor-pointer"
                  >
                    {chip.label}
                    <X className="h-3 w-3" />
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800 underline ml-1 cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="h-4 w-1/3 rounded bg-slate-200" />
                  <div className="mt-4 h-6 w-4/5 rounded bg-slate-200" />
                  <div className="mt-3 h-4 w-full rounded bg-slate-100" />
                  <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : results && results.items.length > 0 ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {results.items.map((scheme) => (
                  <SchemeCard key={scheme.slug} scheme={scheme} />
                ))}
              </div>
              <Pagination
                page={results.page}
                totalPages={results.totalPages}
                total={results.total}
                limit={results.limit}
                onPageChange={(nextPage) => updateFilters({ page: nextPage })}
              />
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <p className="text-lg font-bold text-slate-900">
                No schemes matched your current filters
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Try broadening your search terms or clearing some sidebar filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative ml-auto h-full w-full max-w-sm overflow-y-auto bg-slate-50 p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-bold text-slate-900">Filters</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <FilterSidebar
              facets={facets}
              filters={filters}
              onChange={(patch) => {
                updateFilters(patch);
              }}
              onReset={() => {
                resetFilters();
                setMobileFiltersOpen(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
