import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileCheck2,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { fetchFacets, matchEligibility } from "../api/client";
import { Pagination } from "../components/Pagination";
import { SchemeCard } from "../components/SchemeCard";
import { useCitizenProfile } from "../state/CitizenProfileContext";
import type { CitizenProfile } from "../types/benefitStack";
import {
  EligibilityInput,
  EligibilityResponse,
  FacetsResponse,
} from "../types/scheme";

/** Profile facts shared between the wizard and the shared citizen profile. */
function eligibilityFieldsFromProfile(p: CitizenProfile): Partial<EligibilityInput> {
  const out: Partial<EligibilityInput> = {};
  if (p.age !== undefined) out.age = p.age;
  if (p.gender !== undefined) out.gender = p.gender;
  if (p.state !== undefined) out.state = p.state;
  if (p.residence !== undefined) out.residence = p.residence;
  if (p.caste !== undefined) out.caste = p.caste;
  if (p.disability !== undefined) out.disability = p.disability;
  if (p.bpl !== undefined) out.bpl = p.bpl;
  if (p.isStudent !== undefined) out.isStudent = p.isStudent;
  if (p.occupation !== undefined) out.occupation = p.occupation;
  if (p.annualIncome !== undefined) out.annualIncome = p.annualIncome;
  return out;
}

function profileFieldsFromEligibility(f: EligibilityInput): Partial<CitizenProfile> {
  return {
    age: f.age,
    gender: f.gender,
    state: f.state || undefined,
    residence: f.residence,
    caste: f.caste as CitizenProfile["caste"],
    disability: f.disability,
    bpl: f.bpl,
    isStudent: f.isStudent,
    occupation: f.occupation || undefined,
    annualIncome: f.annualIncome,
  };
}

const STORAGE_KEY = "myscheme_eligibility_profile_v1";
const DIGILOCKER_META_KEY = "myscheme_digilocker_sync_v1";

interface DigiLockerSyncMeta {
  verifiedDocTypes?: string[];
  warnings?: string[];
}

const DEFAULT_FORM: EligibilityInput = {
  age: 22,
  gender: "female",
  state: "",
  includeCentral: true,
  residence: "rural",
  caste: "General",
  disability: false,
  bpl: false,
  isStudent: false,
  occupation: "",
  annualIncome: 250000,
  category: undefined,
  level: undefined,
  applicationMode: undefined,
  keyword: "",
  onlyTailored: false,
  page: 1,
  limit: 12,
};

const INCOME_PRESETS = [
  { label: "Up to ₹1 Lakh", value: 100000 },
  { label: "Up to ₹2.5 Lakh", value: 250000 },
  { label: "Up to ₹5 Lakh", value: 500000 },
  { label: "Up to ₹8 Lakh", value: 800000 },
  { label: "Above ₹8 Lakh", value: 1500000 },
];

export function EligibilityPage() {
  const [step, setStep] = useState<number>(1);
  const [facets, setFacets] = useState<FacetsResponse | null>(null);
  const { profile: sharedProfile, updateProfile, clearFacts } = useCitizenProfile();
  const [form, setForm] = useState<EligibilityInput>(() => {
    let base = DEFAULT_FORM;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        base = { ...DEFAULT_FORM, ...(JSON.parse(saved) as Partial<EligibilityInput>) };
      }
    } catch {
      // ignore storage errors
    }
    // Facts confirmed elsewhere (e.g. BenefitStack) take precedence over stale wizard values.
    return { ...base, ...eligibilityFieldsFromProfile(sharedProfile) };
  });

  const [results, setResults] = useState<EligibilityResponse | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [digiMeta] = useState<DigiLockerSyncMeta>(() => {
    try {
      const raw = localStorage.getItem(DIGILOCKER_META_KEY);
      if (raw) return JSON.parse(raw) as DigiLockerSyncMeta;
    } catch {
      // ignore
    }
    return {};
  });

  useEffect(() => {
    fetchFacets()
      .then(setFacets)
      .catch((err) => console.error("Failed to load facets:", err));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
  }, [form]);

  const runMatch = async (payload: EligibilityInput) => {
    setLoading(true);
    setError(null);
    try {
      const cleanPayload: EligibilityInput = {
        ...payload,
        state: payload.state || undefined,
        occupation: payload.occupation || undefined,
        keyword: payload.keyword?.trim() || undefined,
      };
      // Submitting confirms these facts — publish them to the shared citizen profile.
      updateProfile(profileFieldsFromEligibility(cleanPayload));
      const data = await matchEligibility(cleanPayload);
      setResults(data);
      setSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to evaluate eligibility");
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (patch: Partial<EligibilityInput>) => {
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const handleReset = () => {
    setForm(DEFAULT_FORM);
    setResults(null);
    setSubmitted(false);
    setStep(1);
    clearFacts([
      "age",
      "gender",
      "state",
      "residence",
      "caste",
      "disability",
      "bpl",
      "isStudent",
      "occupation",
      "annualIncome",
    ]);
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(DIGILOCKER_META_KEY);
  };

  const handleResultFilterChange = (patch: Partial<EligibilityInput>) => {
    const next = { ...form, ...patch };
    setForm(next);
    void runMatch(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
          <Sparkles className="h-3.5 w-3.5" />
          Eligibility Checker — No Login Required
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          Find Schemes For You
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Tell us about yourself to discover Central and State/UT government schemes that
          match your profile.
        </p>
      </div>

      {/* Wizard Form View */}
      {!submitted ? (
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-sky-200 bg-sky-50/70 px-5 py-3.5 text-xs">
            <div className="flex items-center gap-2 text-sky-950 font-medium">
              <FileCheck2 className="h-4 w-4 text-sky-700 shrink-0" />
              <span>
                {form.verifiedDocTypes && form.verifiedDocTypes.length > 0
                  ? `DigiLocker synced (${form.verifiedDocTypes.length} docs verified). Review auto-filled fields & fill any remaining gaps.`
                  : "Want to skip typing? Auto-fill your profile with DigiLocker / PDF upload or talk to AI."}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/digilocker"
                className="rounded-lg bg-sky-700 px-3 py-1.5 font-bold text-white hover:bg-sky-800"
              >
                DigiLocker Auto-Fill
              </Link>
              <Link
                to="/chat"
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 font-bold text-emerald-800 hover:bg-emerald-50"
              >
                <Bot className="h-3.5 w-3.5" />
                AI Chat
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          {/* Step Progress Bar */}
          <div className="mb-8">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
              <span>Step {step} of 4</span>
              <span>{Math.round((step / 4) * 100)}% Complete</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${(step / 4) * 100}%` }}
              />
            </div>
          </div>

          {/* Step 1: Gender & Age */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  1. Basic Demographics
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Select your gender and current age.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2.5">
                  Gender
                </label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { value: "female", label: "Female" },
                    { value: "male", label: "Male" },
                    { value: "transgender", label: "Transgender" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateForm({
                          gender: opt.value as EligibilityInput["gender"],
                        })
                      }
                      className={`rounded-xl border py-3 px-4 text-sm font-semibold transition cursor-pointer ${
                        form.gender === opt.value
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="age-input"
                  className="block text-sm font-semibold text-slate-800 mb-2"
                >
                  Age (Years):{" "}
                  <span className="text-emerald-700 font-bold">{form.age ?? 0}</span>
                </label>
                <div className="flex items-center gap-4">
                  <input
                    id="age-input"
                    type="range"
                    min={0}
                    max={100}
                    value={form.age ?? 22}
                    onChange={(e) => updateForm({ age: Number(e.target.value) })}
                    className="flex-1 accent-emerald-600"
                  />
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={form.age ?? ""}
                    onChange={(e) =>
                      updateForm({
                        age: e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                    className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Step 2: State & Residence */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  2. State &amp; Area of Residence
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Schemes vary significantly by domicile state and urban/rural status.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Select Your State / Union Territory
                </label>
                <select
                  value={form.state ?? ""}
                  onChange={(e) => updateForm({ state: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                >
                  <option value="">All India (Show Central &amp; All-State Schemes)</option>
                  {facets?.states.map((st) => (
                    <option key={st.value} value={st.value}>
                      {st.value}
                    </option>
                  ))}
                </select>

                <label className="mt-3 flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.includeCentral}
                    onChange={(e) => updateForm({ includeCentral: e.target.checked })}
                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Also include Central Government (All-India) schemes
                </label>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2.5">
                  Area of Residence
                </label>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { value: "rural", label: "Rural (Village / Gram Panchayat)" },
                    { value: "urban", label: "Urban (Town / Municipal Corp)" },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        updateForm({
                          residence: opt.value as EligibilityInput["residence"],
                        })
                      }
                      className={`rounded-xl border py-3 px-4 text-sm font-semibold transition cursor-pointer ${
                        form.residence === opt.value
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step 3: Caste, Disability, BPL */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  3. Social Category &amp; Special Criteria
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Used to identify reservation-linked scholarships, subsidies, and welfare
                  pensions.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2.5">
                  Caste / Social Category
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {(["General", "OBC", "SC", "ST"] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => updateForm({ caste: cat })}
                      className={`rounded-xl border py-3 px-4 text-sm font-semibold transition cursor-pointer ${
                        form.caste === cat
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Are you Differently Abled (PwD)?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "No", value: false },
                      { label: "Yes", value: true },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => updateForm({ disability: opt.value })}
                        className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${
                          form.disability === opt.value
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    Below Poverty Line (BPL) Card?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "No", value: false },
                      { label: "Yes", value: true },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => updateForm({ bpl: opt.value })}
                        className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${
                          form.bpl === opt.value
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Step 4: Student / Occupation / Income */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  4. Education, Occupation &amp; Family Income
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Final step to match income ceilings and occupation-focused schemes.
                </p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Are you currently a Student?
                </label>
                <div className="grid grid-cols-2 gap-3 max-w-xs">
                  {[
                    { label: "No", value: false },
                    { label: "Yes", value: true },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={() => updateForm({ isStudent: opt.value })}
                      className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${
                        form.isStudent === opt.value
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Occupation / Target Group (Optional)
                </label>
                <select
                  value={form.occupation ?? ""}
                  onChange={(e) => updateForm({ occupation: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900"
                >
                  <option value="">Any / Not Specific</option>
                  {facets?.occupations.map((occ) => (
                    <option key={occ.value} value={occ.value}>
                      {occ.value}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Annual Family Income (INR)
                </label>
                <div className="flex flex-wrap gap-2 mb-3">
                  {INCOME_PRESETS.map((preset) => (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => updateForm({ annualIncome: preset.value })}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        form.annualIncome === preset.value
                          ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="number"
                  min={0}
                  step={10000}
                  value={form.annualIncome ?? ""}
                  onChange={(e) =>
                    updateForm({
                      annualIncome:
                        e.target.value === "" ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="Enter exact annual income in ₹"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-2">
                  Optional Keyword (e.g., tractor, scholarship, business, house)
                </label>
                <input
                  type="text"
                  value={form.keyword ?? ""}
                  onChange={(e) => updateForm({ keyword: e.target.value })}
                  placeholder="Leave blank to see all eligible schemes"
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
              >
                Next Step
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={loading}
                onClick={() => void runMatch({ ...form, page: 1 })}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                {loading ? "Finding Schemes..." : "Find My Schemes"}
              </button>
            )}
          </div>
          </div>
        </div>
      ) : (
        /* Results View */
        <div className="space-y-6">
          {/* Summary Banner */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                {results ? results.total.toLocaleString() : 0} Eligible Schemes Found
              </h2>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-emerald-900">
                {form.age !== undefined && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                    Age: {form.age}
                  </span>
                )}
                {form.gender && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200 capitalize">
                    {form.gender}
                  </span>
                )}
                <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                  {form.state || "All India"}
                </span>
                {form.caste && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                    {form.caste}
                  </span>
                )}
                {form.residence && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200 capitalize">
                    {form.residence}
                  </span>
                )}
                {form.annualIncome !== undefined && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                    Income: ₹{form.annualIncome.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                Edit Answers
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Start Over
              </button>
            </div>
          </div>

          {/* Results Level Tabs & Tailored Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "All Levels", value: undefined },
                {
                  label: `Central (${results?.breakdown.central ?? 0})`,
                  value: "Central" as const,
                },
                {
                  label: `State / UT (${results?.breakdown.state ?? 0})`,
                  value: "State/ UT" as const,
                },
              ].map((tab) => (
                <button
                  key={tab.label}
                  type="button"
                  onClick={() =>
                    handleResultFilterChange({ level: tab.value, page: 1 })
                  }
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                    form.level === tab.value
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.onlyTailored}
                onChange={(e) =>
                  handleResultFilterChange({
                    onlyTailored: e.target.checked,
                    page: 1,
                  })
                }
                className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              Show strictly tailored matches only
            </label>
          </div>

          {/* Dynamic Category Filter Pills */}
          {results && results.breakdown.categories.length > 0 && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  handleResultFilterChange({ category: undefined, page: 1 })
                }
                className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                  !form.category
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                All Categories
              </button>
              {results.breakdown.categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() =>
                    handleResultFilterChange({
                      category: form.category === cat.value ? undefined : cat.value,
                      page: 1,
                    })
                  }
                  className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                    form.category === cat.value
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat.value} ({cat.count})
                </button>
              ))}
            </div>
          )}

          {digiMeta.warnings && digiMeta.warnings.length > 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 space-y-1">
              {digiMeta.warnings.map((w) => (
                <p key={w} className="text-xs font-medium text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                  {w}
                </p>
              ))}
            </div>
          )}

          {/* Matched Schemes Grid */}
          {loading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white"
                />
              ))}
            </div>
          ) : results && results.items.length > 0 ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                {results.items.map((item) => (
                  <SchemeCard
                    key={item.slug}
                    scheme={item}
                    matchReasons={item.matchReasons}
                    eligibilityPreview={item.eligibilityPreview}
                    documentReadiness={item.documentReadiness}
                  />
                ))}
              </div>
              <Pagination
                page={results.page}
                totalPages={results.totalPages}
                total={results.total}
                limit={results.limit}
                onPageChange={(nextPage) =>
                  handleResultFilterChange({ page: nextPage })
                }
              />
            </>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
              <p className="text-lg font-bold text-slate-900">
                No schemes matched all selected constraints
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Try disabling &quot;strictly tailored matches only&quot; or adjusting your
                keyword/category filter.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
