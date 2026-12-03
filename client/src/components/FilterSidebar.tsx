import { RotateCcw, SlidersHorizontal } from "lucide-react";
import { FacetsResponse, SchemeListParams } from "../types/scheme";

interface FilterSidebarProps {
  facets: FacetsResponse | null;
  filters: SchemeListParams;
  onChange: (next: Partial<SchemeListParams>) => void;
  onReset: () => void;
}

export function FilterSidebar({
  facets,
  filters,
  onChange,
  onReset,
}: FilterSidebarProps) {
  const selectedCats = filters.category ?? [];

  const toggleCategory = (cat: string) => {
    const exists = selectedCats.includes(cat);
    const updated = exists
      ? selectedCats.filter((c) => c !== cat)
      : [...selectedCats, cat];
    onChange({ category: updated, page: 1 });
  };

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
          <span>Filter Schemes</span>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Scheme Level */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Scheme Level
        </h4>
        <div className="mt-2.5 grid grid-cols-3 gap-1.5">
          {[
            { label: "All", value: undefined },
            { label: "Central", value: "Central" },
            { label: "State/ UT", value: "State/ UT" },
          ].map((opt) => {
            const active = filters.level === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onChange({ level: opt.value, page: 1 })}
                className={`rounded-lg px-2 py-1.5 text-xs font-semibold border transition ${
                  active
                    ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* State / UT */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          State / Union Territory
          <select
            value={filters.state ?? ""}
            onChange={(e) => onChange({ state: e.target.value || undefined, page: 1 })}
            className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none"
          >
            <option value="">All States &amp; UTs</option>
            {facets?.states.map((st) => (
              <option key={st.value} value={st.value}>
                {st.value} ({st.count})
              </option>
            ))}
          </select>
        </label>

        {filters.state && (
          <label className="mt-2 flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(filters.includeCentral)}
              onChange={(e) =>
                onChange({ includeCentral: e.target.checked, page: 1 })
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Include Central / All-India schemes
          </label>
        )}
      </div>

      {/* Categories */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Scheme Category
        </h4>
        <div className="directory-filter-list mt-2.5 max-h-56 space-y-1.5 overflow-y-auto pr-1">
          {facets?.categories.map((cat) => {
            const checked = selectedCats.includes(cat.value);
            return (
              <label
                key={cat.value}
                className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 text-xs hover:bg-slate-50 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCategory(cat.value)}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className={checked ? "font-semibold text-emerald-800" : ""}>
                    {cat.value}
                  </span>
                </span>
                <span className="text-[11px] text-slate-400">{cat.count}</span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Target Gender & Caste */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Target Gender
            <select
              value={filters.gender ?? ""}
              onChange={(e) => onChange({ gender: e.target.value || undefined, page: 1 })}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800"
            >
              <option value="">All</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Social Category
            <select
              value={filters.caste ?? ""}
              onChange={(e) => onChange({ caste: e.target.value || undefined, page: 1 })}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800"
            >
              <option value="">All</option>
              <option value="General">General</option>
              <option value="OBC">OBC</option>
              <option value="SC">SC</option>
              <option value="ST">ST</option>
            </select>
          </label>
        </div>
      </div>

      {/* Residence & Application Mode */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Residence
            <select
              value={filters.residence ?? ""}
              onChange={(e) =>
                onChange({ residence: e.target.value || undefined, page: 1 })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800"
            >
              <option value="">Both</option>
              <option value="rural">Rural</option>
              <option value="urban">Urban</option>
            </select>
          </label>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
            Mode
            <select
              value={filters.applicationMode ?? ""}
              onChange={(e) =>
                onChange({ applicationMode: e.target.value || undefined, page: 1 })
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-800"
            >
              <option value="">All</option>
              {facets?.applicationModes.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.value}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Benefit Type */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          Benefit Type
          <select
            value={filters.benefitType ?? ""}
            onChange={(e) =>
              onChange({ benefitType: e.target.value || undefined, page: 1 })
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          >
            <option value="">All Benefit Types</option>
            {facets?.benefitTypes.map((b) => (
              <option key={b.value} value={b.value}>
                {b.value} ({b.count})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Occupation / Beneficiary Group */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          Occupation / Group
          <select
            value={filters.occupation ?? ""}
            onChange={(e) =>
              onChange({ occupation: e.target.value || undefined, page: 1 })
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          >
            <option value="">All Groups</option>
            {facets?.occupations.map((occ) => (
              <option key={occ.value} value={occ.value}>
                {occ.value} ({occ.count})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Ministry / Department */}
      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
          Ministry / Department
          <select
            value={filters.ministry ?? ""}
            onChange={(e) =>
              onChange({ ministry: e.target.value || undefined, page: 1 })
            }
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800"
          >
            <option value="">All Ministries &amp; Departments</option>
            {facets?.ministries.map((m) => (
              <option key={m.value} value={m.value}>
                {m.value} ({m.count})
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Special Toggles */}
      <div className="space-y-2 border-t border-slate-100 pt-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          Special Eligibility
        </h4>

        <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(filters.disability)}
              onChange={(e) =>
                onChange({ disability: e.target.checked || undefined, page: 1 })
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Differently Abled (PwD)
          </span>
          <span className="text-slate-400">{facets?.special.disability ?? 0}</span>
        </label>

        <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(filters.bpl)}
              onChange={(e) =>
                onChange({ bpl: e.target.checked || undefined, page: 1 })
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            BPL / Below Poverty Line
          </span>
          <span className="text-slate-400">{facets?.special.bpl ?? 0}</span>
        </label>

        <label className="flex items-center justify-between text-xs text-slate-700 cursor-pointer">
          <span className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(filters.student)}
              onChange={(e) =>
                onChange({ student: e.target.checked || undefined, page: 1 })
              }
              className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            Student / Scholarship Focus
          </span>
          <span className="text-slate-400">{facets?.special.student ?? 0}</span>
        </label>
      </div>
    </aside>
  );
}
