import { useEffect, useState } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { tCaste, tGender, tOccupation, tResidence, tState } from "../../i18n/taxonomies";
import type { CitizenProfile, CitizenProfileKey } from "../../types/benefitStack";
import type { AppLanguage } from "../../types/scheme";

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

const LOCAL_FACT_LABELS: Record<CitizenProfileKey, { hi: string; mr: string }> = {
  age: { hi: "आयु", mr: "वय" },
  gender: { hi: "लिंग", mr: "लिंग" },
  state: { hi: "राज्य / केंद्र शासित प्रदेश", mr: "राज्य / केंद्रशासित प्रदेश" },
  residence: { hi: "निवास क्षेत्र", mr: "निवास क्षेत्र" },
  caste: { hi: "सामाजिक वर्ग", mr: "सामाजिक प्रवर्ग" },
  disability: { hi: "दिव्यांग व्यक्ति", mr: "दिव्यांग व्यक्ती" },
  bpl: { hi: "BPL परिवार", mr: "BPL कुटुंब" },
  isStudent: { hi: "वर्तमान में छात्र/छात्रा", mr: "सध्या विद्यार्थी आहात" },
  occupation: { hi: "व्यवसाय", mr: "व्यवसाय" },
  annualIncome: { hi: "वार्षिक पारिवारिक आय", mr: "वार्षिक कौटुंबिक उत्पन्न" },
  monthlyIncome: { hi: "आपकी मासिक आय", mr: "तुमचे मासिक उत्पन्न" },
  disabilityPercent: { hi: "प्रमाणित दिव्यांगता", mr: "प्रमाणित दिव्यांगत्व" },
  educationLevel: { hi: "वर्तमान कक्षा / पाठ्यक्रम", mr: "सध्याची इयत्ता / अभ्यासक्रम" },
  landholdingFarmerFamily: { hi: "परिवार के पास कृषि भूमि है", mr: "कुटुंबाकडे शेतीयोग्य जमीन आहे" },
  familyIncomeTaxPayer: { hi: "परिवार में कोई आयकर दाता है", mr: "कुटुंबात कोणी आयकर भरला आहे" },
  incomeTaxPayer: { hi: "मैंने आयकर भरा है", mr: "मी आयकर भरला आहे" },
  governmentEmployee: { hi: "नियमित सरकारी / PSU नौकरी", mr: "नियमित सरकारी / PSU नोकरी" },
  familyGovernmentEmployee: { hi: "परिवार में सरकारी / PSU कर्मचारी या सेवानिवृत्त", mr: "कुटुंबातील व्यक्ती सरकारी / PSU सेवेत किंवा निवृत्त" },
  familyPensionerAbove10k: { hi: "परिवार में ₹10,000+/माह पेंशनभोगी", mr: "कुटुंबात ₹१०,०००+/महिना पेन्शनधारक" },
  familyRegisteredProfessional: { hi: "परिवार में पंजीकृत पेशेवर (डॉक्टर/CA आदि)", mr: "कुटुंबात नोंदणीकृत व्यावसायिक (डॉक्टर/CA इ.)" },
  familyConstitutionalPostHolder: { hi: "परिवार में संवैधानिक या निर्वाचित पद", mr: "कुटुंबात घटनात्मक किंवा लोकप्रतिनिधी पद" },
  pregnantOrLactating: { hi: "गर्भवती या स्तनपान कराने वाली माता", mr: "गर्भवती किंवा स्तनदा माता" },
  childBirthOrder: { hi: "बच्चे का जन्म क्रम", mr: "अपत्याचा जन्म क्रम" },
  secondChildIsGirl: { hi: "दूसरी संतान बालिका है", mr: "दुसरे अपत्य मुलगी आहे" },
  widow: { hi: "विधवा", mr: "विधवा" },
  socialSecurityMember: { hi: "EPFO / NPS / ESIC सदस्य", mr: "EPFO / NPS / ESIC सदस्य" },
  houselessOrKutchaHouse: { hi: "बेघर या कच्चा घर", mr: "बेघर किंवा कच्चे घर" },
};

const EDU_MAP: Record<string, { hi: string; mr: string }> = {
  not_studying: { hi: "पढ़ाई नहीं कर रहे", mr: "शिक्षण घेत नाही" },
  class_1_8: { hi: "कक्षा 1–8", mr: "इयत्ता १–८" },
  class_9_10: { hi: "कक्षा 9–10", mr: "इयत्ता ९–१०" },
  class_11_12: { hi: "कक्षा 11–12", mr: "इयत्ता ११–१२" },
  diploma_iti: { hi: "डिप्लोमा / ITI", mr: "पदविका / ITI" },
  undergraduate: { hi: "स्नातक (UG)", mr: "पदवी (UG)" },
  postgraduate: { hi: "स्नातकोत्तर (PG)", mr: "पदव्युत्तर (PG)" },
  doctoral: { hi: "पीएचडी / डॉक्टरेट", mr: "पीएच.डी. / डॉक्टरेट" },
};

const CHILD_ORDER_MAP: Record<string, { hi: string; mr: string }> = {
  "1": { hi: "पहली संतान", mr: "पहिले अपत्य" },
  "2": { hi: "दूसरी संतान", mr: "दुसरे अपत्य" },
  "3": { hi: "तीसरी या बाद की संतान", mr: "तिसरे किंवा त्यानंतरचे अपत्य" },
};

export function getFactLabel(fact: CitizenProfileKey, language: AppLanguage): string {
  if (language === "en") return FACT_SPECS[fact].label;
  return LOCAL_FACT_LABELS[fact]?.[language] ?? FACT_SPECS[fact].label;
}

function getOptionLabel(fact: CitizenProfileKey, value: string, fallback: string, language: AppLanguage): string {
  if (language === "en") return fallback;
  if (fact === "state") return tState(value, language);
  if (fact === "gender") return tGender(value, language);
  if (fact === "residence") return tResidence(value, language);
  if (fact === "caste") return tCaste(value, language);
  if (fact === "occupation") {
    if (value === "Salaried / Other") return language === "hi" ? "वेतनभोगी / अन्य" : "पगारदार / इतर";
    return tOccupation(value, language);
  }
  if (fact === "educationLevel") return EDU_MAP[value]?.[language] ?? fallback;
  if (fact === "childBirthOrder") return CHILD_ORDER_MAP[value]?.[language] ?? fallback;
  return fallback;
}

function getSuffix(suffix: string | undefined, language: AppLanguage): string | undefined {
  if (!suffix || language === "en") return suffix;
  if (suffix === "years") return language === "hi" ? "वर्ष" : "वर्षे";
  if (suffix === "₹ / year") return language === "hi" ? "₹ / वर्ष" : "₹ / वर्ष";
  if (suffix === "₹ / month") return language === "hi" ? "₹ / माह" : "₹ / महिना";
  return suffix;
}

const NUMERIC_SELECT_KEYS = new Set<CitizenProfileKey>(["childBirthOrder"]);

interface FactInputProps {
  fact: CitizenProfileKey;
  profile: CitizenProfile;
  onChange: (patch: Partial<CitizenProfile>) => void;
  compact?: boolean;
}

export function FactInput({ fact, profile, onChange, compact }: FactInputProps) {
  const { language, t } = useLanguage();
  const spec = FACT_SPECS[fact];
  const label = getFactLabel(fact, language);
  const value = profile[fact];
  const [draft, setDraft] = useState<string>(value === undefined ? "" : String(value));

  useEffect(() => {
    setDraft(value === undefined ? "" : String(value));
  }, [value]);

  const set = (v: unknown) => onChange({ [fact]: v } as Partial<CitizenProfile>);

  if (spec.type === "boolean") {
    return (
      <div className="flex gap-1.5" role="group" aria-label={label}>
        {[
          { v: true, l: t.common.yes },
          { v: false, l: t.common.no },
        ].map((opt) => (
          <button
            key={String(opt.v)}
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
        aria-label={label}
        value={value === undefined ? "" : String(value)}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") return set(undefined);
          set(NUMERIC_SELECT_KEYS.has(fact) ? Number(raw) : raw);
        }}
        className={`w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 ${compact ? "" : "sm:text-sm"}`}
      >
        <option value="">{t.benefitStack.notAnswered}</option>
        {spec.options.map((o) => (
          <option key={o.value} value={o.value}>
            {getOptionLabel(fact, o.value, o.label, language)}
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

  const localizedSuffix = spec.type === "number" ? getSuffix(spec.suffix, language) : undefined;

  return (
    <div className="flex items-center gap-2">
      <input
        aria-label={label}
        type={spec.type === "number" ? "number" : "text"}
        inputMode={spec.type === "number" ? "numeric" : undefined}
        min={spec.type === "number" ? spec.min : undefined}
        max={spec.type === "number" ? spec.max : undefined}
        step={spec.type === "number" ? spec.step ?? 1 : undefined}
        value={draft}
        placeholder={t.benefitStack.notAnswered}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
      />
      {localizedSuffix && (
        <span className="shrink-0 text-[11px] text-slate-500">{localizedSuffix}</span>
      )}
    </div>
  );
}
