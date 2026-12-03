import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  CheckCircle2,
  FileText,
  LogIn,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  fetchFacets,
  matchEligibility,
  translateSchemeSummaries,
} from "../api/client";
import { Pagination } from "../components/Pagination";
import { SchemeCard } from "../components/SchemeCard";
import { Layers } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  tCaste,
  tCategory,
  tGender,
  tOccupation,
  tResidence,
  tState,
} from "../i18n/taxonomies";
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
  if (p.disabilityPercent !== undefined) out.disabilityPct = p.disabilityPercent;
  if (p.bpl !== undefined) out.bpl = p.bpl;
  if (p.isStudent !== undefined) out.isStudent = p.isStudent;
  if (p.governmentEmployee !== undefined) out.isGovEmployee = p.governmentEmployee;
  if (p.occupation !== undefined) out.occupation = p.occupation;
  if (p.annualIncome !== undefined) out.annualIncome = p.annualIncome;
  return out;
}

function normalizeSharedCaste(c: EligibilityInput["caste"]): CitizenProfile["caste"] {
  if (c === "General" || c === "OBC" || c === "SC" || c === "ST") return c;
  if (c === "PVTG") return "ST";
  if (c === "DNT") return "OBC";
  return undefined;
}

function profileFieldsFromEligibility(f: EligibilityInput): Partial<CitizenProfile> {
  return {
    age: f.age,
    gender: f.gender,
    state: f.state || undefined,
    residence: f.residence,
    caste: normalizeSharedCaste(f.caste),
    disability: f.disability,
    disabilityPercent: f.disability ? f.disabilityPct : undefined,
    bpl: f.bpl,
    isStudent: f.isStudent,
    governmentEmployee: f.isGovEmployee,
    widow: f.maritalStatus === "Widowed" ? true : undefined,
    occupation: f.occupation || undefined,
    annualIncome: f.annualIncome,
  };
}

const STORAGE_KEY = "myscheme_eligibility_profile_v1";

const DEFAULT_FORM: EligibilityInput = {
  age: 22,
  gender: "female",
  state: "",
  includeCentral: true,
  residence: "rural",
  caste: "General",
  minority: false,
  maritalStatus: "Never Married",
  disability: false,
  disabilityPct: 40,
  bpl: false,
  economicDistress: false,
  isStudent: false,
  isGovEmployee: false,
  employmentStatus: "Unemployed",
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

export function EligibilityPage() {
  const { user, userDocuments, savedProfile } = useAuth();
  const { language, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const isAutoMatch = searchParams.get("autoMatch") === "1";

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
    // Facts confirmed elsewhere (e.g. BenefitStack) take precedence unless arriving from Chatbot autoMatch.
    return isAutoMatch ? base : { ...base, ...eligibilityFieldsFromProfile(sharedProfile) };
  });

  const [results, setResults] = useState<EligibilityResponse | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const prevLangRef = useRef(language);
  const runIdRef = useRef(0);

  useEffect(() => {
    fetchFacets()
      .then(setFacets)
      .catch((err) => console.error("Failed to load facets:", err));
  }, []);

  const runMatch = async (payload: EligibilityInput) => {
    const reqId = ++runIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const cleanPayload: EligibilityInput = {
        ...payload,
        state: payload.state || undefined,
        occupation: payload.occupation || undefined,
        keyword: payload.keyword?.trim() || undefined,
        disabilityPct: payload.disability ? payload.disabilityPct : undefined,
        lang: language,
      };
      // Submitting confirms these facts — publish them to the shared citizen profile.
      updateProfile(profileFieldsFromEligibility(cleanPayload));
      const data = await matchEligibility(cleanPayload);
      if (runIdRef.current !== reqId) return;
      setResults(data);
      setSubmitted(true);
      setLoading(false);

      if (language === "hi" || language === "mr") {
        const untranslatedSlugs = data.items
          .filter((item) => !item.isTranslated)
          .map((item) => item.slug);
        if (untranslatedSlugs.length > 0) {
          translateSchemeSummaries(untranslatedSlugs, language)
            .then((map) => {
              if (runIdRef.current !== reqId || Object.keys(map).length === 0) return;
              setResults((prev) =>
                prev
                  ? {
                      ...prev,
                      items: prev.items.map((item) => {
                        const tr = map[item.slug];
                        return tr
                          ? {
                              ...item,
                              name: tr.name,
                              description: tr.description || item.description,
                              ministry: tr.ministry ?? item.ministry,
                              isTranslated: true,
                            }
                          : item;
                      }),
                    }
                  : prev
              );
            })
            .catch((err) => console.warn("Eligibility batch translation failed:", err));
        }
      }
    } catch (err: unknown) {
      if (runIdRef.current !== reqId) return;
      setError(err instanceof Error ? err.message : "Failed to evaluate eligibility");
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAutoMatch && !submitted) {
      void runMatch(form);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAutoMatch]);

  useEffect(() => {
    if (prevLangRef.current !== language) {
      prevLangRef.current = language;
      if (submitted) {
        void runMatch(form);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, submitted]);

  useEffect(() => {
    if (savedProfile && !submitted && !isAutoMatch) {
      setForm((prev) => ({ ...prev, ...savedProfile, page: 1 }));
    }
  }, [savedProfile, submitted, isAutoMatch]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
  }, [form]);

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
  };

  const handleResultFilterChange = (patch: Partial<EligibilityInput>) => {
    const next = { ...form, ...patch };
    setForm(next);
    void runMatch(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const maritalKeys = [
    "Never Married",
    "Married",
    "Widowed",
    "Divorced",
    "Separated",
  ] as const;

  const employmentKeys = [
    "Employed",
    "Unemployed",
    "Self-Employed / Entrepreneur",
  ] as const;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
          <Sparkles className="h-3.5 w-3.5" />
          {t.eligibility.badge}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          {t.eligibility.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.eligibility.subtitle}</p>
      </div>

      {/* Wizard Form View */}
      {!submitted ? (
        <div className="mx-auto max-w-3xl space-y-4">
          {/* Document List Status / Login Prompt */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs shadow-xs">
            <div className="flex items-center gap-2 text-slate-800 font-medium">
              <FileText className="h-4 w-4 text-emerald-600 shrink-0" />
              {user ? (
                <span>
                  {t.eligibility.loggedInPrefix} <strong>{user.email}</strong> (
                  {userDocuments.length} {t.eligibility.docsInListMid}
                </span>
              ) : (
                <span>{t.eligibility.guestPrompt}</span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {user ? (
                <Link
                  to="/my-documents"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                >
                  {t.nav.myDocumentsMobile} ({userDocuments.length})
                </Link>
              ) : (
                <Link
                  to="/login"
                  state={{ from: "/my-documents" }}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white hover:bg-slate-800"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {t.nav.login}
                </Link>
              )}
              <Link
                to="/chat"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-bold text-slate-800 hover:bg-slate-100"
              >
                <Bot className="h-3.5 w-3.5" />
                {t.eligibility.aiChatBtn}
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            {/* Step Progress Bar */}
            <div className="mb-8">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-500 mb-2">
                <span>
                  {t.eligibility.stepPrefix} {step} {t.eligibility.ofTotal}
                </span>
                <span>
                  {Math.round((step / 6) * 100)}
                  {t.eligibility.completeSuffix}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${(step / 6) * 100}%` }}
                />
              </div>
            </div>

            {/* Step 1: Gender & Age */}
            {step === 1 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.eligibility.step1Title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.eligibility.step1Desc}</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2.5">
                    {t.eligibility.genderLabel}
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { value: "female", label: t.eligibility.female },
                      { value: "male", label: t.eligibility.male },
                      { value: "transgender", label: t.eligibility.transgender },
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
                    {t.eligibility.ageLabel}{" "}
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
                      aria-label={t.eligibility.ageLabel}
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

            {/* Step 2: State & Area of Residence */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.eligibility.step2Title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.eligibility.step2Desc}</p>
                </div>

                <div>
                  <label
                    htmlFor="eligibility-state"
                    className="block text-sm font-semibold text-slate-800 mb-2"
                  >
                    {t.eligibility.stateLabel}
                  </label>
                  <select
                    id="eligibility-state"
                    value={form.state ?? ""}
                    onChange={(e) => updateForm({ state: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
                  >
                    <option value="">{t.eligibility.allIndiaOption}</option>
                    {facets?.states.map((st) => (
                      <option key={st.value} value={st.value}>
                        {tState(st.value, language)}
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
                    {t.eligibility.includeCentralLabel}
                  </label>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2.5">
                    {t.eligibility.residenceLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { value: "rural", label: t.eligibility.ruralOption },
                      { value: "urban", label: t.eligibility.urbanOption },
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

            {/* Step 3: Social Category, Minority & Marital Status */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.eligibility.step3Title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.eligibility.step3Desc}</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2.5">
                    {t.eligibility.casteLabel}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {(["General", "OBC", "SC", "ST", "PVTG", "DNT"] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => updateForm({ caste: cat })}
                        className={`rounded-xl border py-2.5 px-3 text-xs sm:text-sm font-semibold transition cursor-pointer ${
                          form.caste === cat
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {tCaste(cat, language)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    {t.eligibility.minorityLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-3 max-w-xs">
                    {[
                      { label: t.common.no, value: false },
                      { label: t.common.yes, value: true },
                    ].map((opt) => (
                      <button
                        key={String(opt.value)}
                        type="button"
                        onClick={() => updateForm({ minority: opt.value })}
                        className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${
                          form.minority === opt.value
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
                  <label
                    htmlFor="eligibility-marital"
                    className="block text-sm font-semibold text-slate-800 mb-2"
                  >
                    {t.eligibility.maritalLabel}
                  </label>
                  <select
                    id="eligibility-marital"
                    value={form.maritalStatus ?? "Never Married"}
                    onChange={(e) =>
                      updateForm({
                        maritalStatus: e.target.value as EligibilityInput["maritalStatus"],
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900"
                  >
                    {maritalKeys.map((k) => (
                      <option key={k} value={k}>
                        {t.eligibility.maritalOptions[k]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Step 4: Differently Abled, BPL & Economic Distress */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.eligibility.step4Title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.eligibility.step4Desc}</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    {t.eligibility.disabilityLabel}
                  </label>
                  <div className="grid grid-cols-2 gap-3 max-w-xs">
                    {[
                      { label: t.common.no, value: false },
                      { label: t.common.yes, value: true },
                    ].map((opt) => (
                      <button
                        key={String(opt.value)}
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

                  {form.disability && (
                    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <label
                        htmlFor="disability-pct"
                        className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2"
                      >
                        {t.eligibility.disabilityPctLabel}{" "}
                        <span className="text-emerald-700">{form.disabilityPct ?? 40}%</span>
                      </label>
                      <input
                        id="disability-pct"
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={form.disabilityPct ?? 40}
                        onChange={(e) =>
                          updateForm({ disabilityPct: Number(e.target.value) })
                        }
                        className="w-full accent-emerald-600"
                      />
                    </div>
                  )}
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      {t.eligibility.bplLabel}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: t.common.no, value: false },
                        { label: t.common.yes, value: true },
                      ].map((opt) => (
                        <button
                          key={String(opt.value)}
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

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      {t.eligibility.distressLabel}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: t.common.no, value: false },
                        { label: t.common.yes, value: true },
                      ].map((opt) => (
                        <button
                          key={String(opt.value)}
                          type="button"
                          onClick={() => updateForm({ economicDistress: opt.value })}
                          className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${
                            form.economicDistress === opt.value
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

            {/* Step 5: Student, Govt Employee, Employment & Occupation */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.eligibility.step5Title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.eligibility.step5Desc}</p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-2">
                      {t.eligibility.studentLabel}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: t.common.no, value: false },
                        { label: t.common.yes, value: true },
                      ].map((opt) => (
                        <button
                          key={String(opt.value)}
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
                      {t.eligibility.govEmployeeLabel}
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: t.common.no, value: false },
                        { label: t.common.yes, value: true },
                      ].map((opt) => (
                        <button
                          key={String(opt.value)}
                          type="button"
                          onClick={() => updateForm({ isGovEmployee: opt.value })}
                          className={`rounded-xl border py-2.5 text-sm font-semibold cursor-pointer ${
                            form.isGovEmployee === opt.value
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

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    {t.eligibility.employmentLabel}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {employmentKeys.map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateForm({ employmentStatus: st })}
                        className={`rounded-xl border py-2.5 px-3 text-xs sm:text-sm font-semibold cursor-pointer ${
                          form.employmentStatus === st
                            ? "border-emerald-600 bg-emerald-50 text-emerald-800"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {t.eligibility.employmentOptions[st]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="eligibility-occupation"
                    className="block text-sm font-semibold text-slate-800 mb-2"
                  >
                    {t.eligibility.occupationLabel}
                  </label>
                  <select
                    id="eligibility-occupation"
                    value={form.occupation ?? ""}
                    onChange={(e) => updateForm({ occupation: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900"
                  >
                    <option value="">{t.eligibility.occupationAny}</option>
                    {facets?.occupations.map((occ) => (
                      <option key={occ.value} value={occ.value}>
                        {tOccupation(occ.value, language)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Step 6: Annual Family Income & Keyword */}
            {step === 6 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900">
                    {t.eligibility.step6Title}
                  </h2>
                  <p className="text-sm text-slate-500 mt-1">{t.eligibility.step6Desc}</p>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-2">
                    {t.eligibility.incomeLabel}
                  </label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {t.eligibility.incomePresets.map((preset) => (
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
                    aria-label={t.eligibility.incomeLabel}
                    step={10000}
                    value={form.annualIncome ?? ""}
                    onChange={(e) =>
                      updateForm({
                        annualIncome:
                          e.target.value === "" ? undefined : Number(e.target.value),
                      })
                    }
                    placeholder={t.eligibility.incomePlaceholder}
                    className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor="eligibility-keyword"
                    className="block text-sm font-semibold text-slate-800 mb-2"
                  >
                    {t.eligibility.keywordLabel}
                  </label>
                  <input
                    id="eligibility-keyword"
                    type="text"
                    value={form.keyword ?? ""}
                    onChange={(e) => updateForm({ keyword: e.target.value })}
                    placeholder={t.eligibility.keywordPlaceholder}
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
                  {t.eligibility.back}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.common.reset}
                </button>
              )}

              {step < 6 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => s + 1)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
                >
                  {t.eligibility.nextStep}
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
                  {loading ? t.eligibility.findingBtn : t.eligibility.findBtn}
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
                {results ? results.total.toLocaleString() : 0}{" "}
                {t.eligibility.resultsCountSuffix}
              </h2>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold text-emerald-900">
                {form.age !== undefined && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                    {t.card.age}: {form.age}
                  </span>
                )}
                {form.gender && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200 capitalize">
                    {tGender(form.gender, language)}
                  </span>
                )}
                <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                  {form.state ? tState(form.state, language) : t.eligibility.allIndiaTag}
                </span>
                {form.caste && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                    {tCaste(form.caste, language)}
                  </span>
                )}
                {form.residence && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200 capitalize">
                    {tResidence(form.residence, language)}
                  </span>
                )}
                {form.annualIncome !== undefined && (
                  <span className="rounded-md bg-white px-2.5 py-1 border border-emerald-200">
                    {t.card.income}: ₹{form.annualIncome.toLocaleString("en-IN")}
                  </span>
                )}
              </div>
              <p className="mt-2.5 text-xs text-slate-700">
                {user ? (
                  <>
                    {t.eligibility.docCompActivePrefix}{" "}
                    <strong>
                      {userDocuments.length} {t.eligibility.docCompActiveSuffix}
                    </strong>{" "}
                    <Link to="/my-documents" className="font-bold underline text-emerald-800">
                      {t.eligibility.updateDocLink}
                    </Link>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="font-bold underline text-emerald-800">
                      {t.eligibility.guestDocPromptLink}
                    </Link>{" "}
                    {t.eligibility.guestDocPromptSuffix}
                  </>
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                to="/benefitstack"
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white shadow-xs hover:bg-emerald-700"
              >
                <Layers className="h-4 w-4" />
                {t.eligibility.benefitStackBtn}
              </Link>
              <button
                type="button"
                onClick={() => setSubmitted(false)}
                className="rounded-xl border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                {t.eligibility.editAnswers}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {t.eligibility.startOver}
              </button>
            </div>
          </div>

          {/* Results Level Tabs & Tailored Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: t.eligibility.allLevelsTab, value: undefined },
                {
                  label: `${t.sidebar.levelCentral} (${results?.breakdown.central ?? 0})`,
                  value: "Central" as const,
                },
                {
                  label: `${t.sidebar.levelState} (${results?.breakdown.state ?? 0})`,
                  value: "State/ UT" as const,
                },
              ].map((tab) => (
                <button
                  key={String(tab.value)}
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
              {t.eligibility.onlyTailoredLabel}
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
                {t.eligibility.allCategoriesPill}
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
                  {tCategory(cat.value, language)} ({cat.count})
                </button>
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
                    documentComparison={item.documentComparison}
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
                {t.eligibility.noMatchedTitle}
              </p>
              <p className="mt-1 text-sm text-slate-600">{t.eligibility.noMatchedDesc}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
