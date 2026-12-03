import { useEffect, useState } from "react";
import type { CitizenProfile, CitizenProfileKey } from "../../types/benefitStack";

type FactSpec =
  | { type: "boolean"; label: string }
  | { type: "number"; label: string; min: number; max: number; step?: number; suffix?: string }
  | { type: "select"; label: string; options: Array<{ value: string; label: string }> }
  | { type: "text"; label: string };

const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
];

/** Input specification for every shared profile fact (labels only — no rules). */
export const FACT_SPECS: Record<CitizenProfileKey, FactSpec> = {
  age: { type: "number", label: "Age", min: 0, max: 120, suffix: "years" },
  gender: {
    type: "select",
    label: "Gender",
    options: [
      { value: "female", label: "Female" },
      { value: "male", label: "Male" },
      { value: "transgender", label: "Transgender" },
    ],
  },
  state: { type: "select", label: "State / UT", options: STATES.map((s) => ({ value: s, label: s })) },
  residence: {
    type: "select",
    label: "Area",
    options: [
      { value: "rural", label: "Rural" },
      { value: "urban", label: "Urban" },
    ],
  },
  caste: {
    type: "select",
    label: "Social category",
    options: ["General", "OBC", "SC", "ST"].map((c) => ({ value: c, label: c })),
  },
  disability: { type: "boolean", label: "Person with disability" },
  bpl: { type: "boolean", label: "BPL household" },
  isStudent: { type: "boolean", label: "Currently a student" },
  occupation: {
    type: "select",
    label: "Occupation",
    options: [
      "Farmer",
      "Student",
      "Unemployed",
      "Entrepreneur / MSME",
      "Artisan / Weaver",
      "Worker / Labourer",
      "Fisherman",
      "Salaried / Other",
    ].map((o) => ({ value: o, label: o })),
  },
  annualIncome: { type: "number", label: "Annual family income", min: 0, max: 100_000_000, step: 1000, suffix: "₹ / year" },
  monthlyIncome: { type: "number", label: "Your monthly income", min: 0, max: 10_000_000, step: 500, suffix: "₹ / month" },
  disabilityPercent: { type: "number", label: "Certified disability", min: 0, max: 100, suffix: "%" },
  educationLevel: {
    type: "select",
    label: "Current class / course",
    options: [
      { value: "not_studying", label: "Not studying" },
      { value: "class_1_8", label: "Class 1–8" },
      { value: "class_9_10", label: "Class 9–10" },
      { value: "class_11_12", label: "Class 11–12" },
      { value: "diploma_iti", label: "Diploma / ITI" },
      { value: "undergraduate", label: "Undergraduate" },
      { value: "postgraduate", label: "Postgraduate" },
      { value: "doctoral", label: "PhD / Doctoral" },
    ],
  },
  landholdingFarmerFamily: { type: "boolean", label: "Family owns cultivable land" },
  familyIncomeTaxPayer: { type: "boolean", label: "A family member paid income tax" },
  incomeTaxPayer: { type: "boolean", label: "I paid income tax" },
  governmentEmployee: { type: "boolean", label: "I hold a regular government / PSU job" },
  familyGovernmentEmployee: { type: "boolean", label: "Family member is a government / PSU employee or retiree" },
  familyPensionerAbove10k: { type: "boolean", label: "Family pensioner with ≥ ₹10,000 / month" },
  familyRegisteredProfessional: { type: "boolean", label: "Family member is a practising professional" },
  familyConstitutionalPostHolder: { type: "boolean", label: "Family member holds/held a constitutional or elected post" },
  pregnantOrLactating: { type: "boolean", label: "Pregnant or lactating" },
  childBirthOrder: {
    type: "select",
    label: "Child's birth order",
    options: [
      { value: "1", label: "First child" },
      { value: "2", label: "Second child" },
      { value: "3", label: "Third or later" },
    ],
  },
  secondChildIsGirl: { type: "boolean", label: "Second child is a girl" },
  widow: { type: "boolean", label: "Widow" },
  socialSecurityMember: { type: "boolean", label: "Member of EPFO / NPS / ESIC" },
  houselessOrKutchaHouse: { type: "boolean", label: "Houseless or kutcha house" },
};

const NUMERIC_SELECT_KEYS = new Set<CitizenProfileKey>(["childBirthOrder"]);

interface FactInputProps {
  fact: CitizenProfileKey;
  profile: CitizenProfile;
  onChange: (patch: Partial<CitizenProfile>) => void;
  compact?: boolean;
}

export function FactInput({ fact, profile, onChange, compact }: FactInputProps) {
  const spec = FACT_SPECS[fact];
  const value = profile[fact];
  const [draft, setDraft] = useState<string>(value === undefined ? "" : String(value));

  useEffect(() => {
    setDraft(value === undefined ? "" : String(value));
  }, [value]);

  const set = (v: unknown) => onChange({ [fact]: v } as Partial<CitizenProfile>);

  if (spec.type === "boolean") {
    return (
      <div className="flex gap-1.5" role="group" aria-label={spec.label}>
        {[
          { v: true, l: "Yes" },
          { v: false, l: "No" },
        ].map((opt) => (
          <button
            key={opt.l}
            type="button"
            onClick={() => set(value === opt.v ? undefined : opt.v)}
            aria-pressed={value === opt.v}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              value === opt.v
                ? "border-emerald-600 bg-emerald-600 text-white"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {opt.l}
          </button>
        ))}
      </div>
    );
  }

  if (spec.type === "select") {
    return (
      <select
        aria-label={spec.label}
        value={value === undefined ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return set(undefined);
          set(NUMERIC_SELECT_KEYS.has(fact) ? Number(raw) : raw);
        }}
        className={`w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${compact ? "" : "sm:text-sm"}`}
      >
        <option value="">Not answered</option>
        {spec.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === "") return set(undefined);
    if (spec.type === "number") {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n < spec.min || n > spec.max) {
        setDraft(value === undefined ? "" : String(value));
        return;
      }
      if (n !== value) set(n);
      return;
    }
    if (trimmed !== value) set(trimmed);
  };

  return (
    <div className="flex items-center gap-2">
      <input
        aria-label={spec.label}
        type={spec.type === "number" ? "number" : "text"}
        inputMode={spec.type === "number" ? "numeric" : undefined}
        min={spec.type === "number" ? spec.min : undefined}
        max={spec.type === "number" ? spec.max : undefined}
        step={spec.type === "number" ? spec.step ?? 1 : undefined}
        value={draft}
        placeholder="Not answered"
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
      />
      {spec.type === "number" && spec.suffix && (
        <span className="shrink-0 text-[11px] text-slate-500">{spec.suffix}</span>
      )}
    </div>
  );
}
