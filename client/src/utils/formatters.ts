export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatAgeRange(min: number | null, max: number | null): string | null {
  if (min === null && max === null) return null;
  if (min !== null && max !== null) return `${min}–${max} yrs`;
  if (min !== null) return `${min}+ yrs`;
  return `Up to ${max} yrs`;
}

export const CATEGORY_STYLE_MAP: Record<
  string,
  { accent: string; bg: string; shortLabel: string }
> = {
  "Social Welfare & Empowerment": {
    accent: "text-emerald-700",
    bg: "bg-emerald-50 border-emerald-200",
    shortLabel: "Social Welfare",
  },
  "Education & Learning": {
    accent: "text-blue-700",
    bg: "bg-blue-50 border-blue-200",
    shortLabel: "Education",
  },
  "Agriculture, Rural & Environment": {
    accent: "text-lime-700",
    bg: "bg-lime-50 border-lime-200",
    shortLabel: "Agriculture & Rural",
  },
  "Skills & Employment": {
    accent: "text-amber-700",
    bg: "bg-amber-50 border-amber-200",
    shortLabel: "Skills & Jobs",
  },
  "Health & Wellness": {
    accent: "text-rose-700",
    bg: "bg-rose-50 border-rose-200",
    shortLabel: "Health",
  },
  "Business & Entrepreneurship": {
    accent: "text-indigo-700",
    bg: "bg-indigo-50 border-indigo-200",
    shortLabel: "Business & MSME",
  },
  "Women and Child": {
    accent: "text-pink-700",
    bg: "bg-pink-50 border-pink-200",
    shortLabel: "Women & Child",
  },
  "Banking, Financial Services and Insurance": {
    accent: "text-cyan-700",
    bg: "bg-cyan-50 border-cyan-200",
    shortLabel: "Banking & Insurance",
  },
  "Housing & Shelter": {
    accent: "text-orange-700",
    bg: "bg-orange-50 border-orange-200",
    shortLabel: "Housing",
  },
  "Sports & Culture": {
    accent: "text-purple-700",
    bg: "bg-purple-50 border-purple-200",
    shortLabel: "Sports & Culture",
  },
  "Science, IT & Communications": {
    accent: "text-sky-700",
    bg: "bg-sky-50 border-sky-200",
    shortLabel: "Science & IT",
  },
  "Transport & Infrastructure": {
    accent: "text-slate-700",
    bg: "bg-slate-100 border-slate-200",
    shortLabel: "Transport",
  },
  "Utility & Sanitation": {
    accent: "text-teal-700",
    bg: "bg-teal-50 border-teal-200",
    shortLabel: "Utility & Sanitation",
  },
  "Public Safety, Law & Justice": {
    accent: "text-red-700",
    bg: "bg-red-50 border-red-200",
    shortLabel: "Law & Justice",
  },
  "Travel & Tourism": {
    accent: "text-violet-700",
    bg: "bg-violet-50 border-violet-200",
    shortLabel: "Travel & Tourism",
  },
};

export function getCategoryStyle(category: string) {
  return (
    CATEGORY_STYLE_MAP[category] ?? {
      accent: "text-emerald-700",
      bg: "bg-emerald-50 border-emerald-200",
      shortLabel: category,
    }
  );
}
