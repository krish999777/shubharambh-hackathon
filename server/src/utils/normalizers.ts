/**
 * Official 15 myScheme categories. Matching longest-first prevents breaking
 * category titles that contain internal commas (e.g., "Agriculture,Rural & Environment").
 */
const CANONICAL_CATEGORIES: Array<{ raw: string; display: string }> = [
  { raw: "Agriculture,Rural & Environment", display: "Agriculture, Rural & Environment" },
  { raw: "Agriculture, Rural & Environment", display: "Agriculture, Rural & Environment" },
  { 
    raw: "Banking,Financial Services and Insurance",
    display: "Banking, Financial Services and Insurance",
  },
  {
    raw: "Banking, Financial Services and Insurance",
    display: "Banking, Financial Services and Insurance",
  },
  { raw: "Business & Entrepreneurship", display: "Business & Entrepreneurship" },
  { raw: "Education & Learning", display: "Education & Learning" },
  { raw: "Health & Wellness", display: "Health & Wellness" },
  { raw: "Housing & Shelter", display: "Housing & Shelter" },
  { raw: "Public Safety,Law & Justice", display: "Public Safety, Law & Justice" },
  { raw: "Public Safety, Law & Justice", display: "Public Safety, Law & Justice" },
  { raw: "Science, IT & Communications", display: "Science, IT & Communications" },
  { raw: "Skills & Employment", display: "Skills & Employment" },
  { raw: "Social welfare & Empowerment", display: "Social Welfare & Empowerment" },
  { raw: "Social Welfare & Empowerment", display: "Social Welfare & Empowerment" },
  { raw: "Sports & Culture", display: "Sports & Culture" },
  { raw: "Transport & Infrastructure", display: "Transport & Infrastructure" },
  { raw: "Travel & Tourism", display: "Travel & Tourism" },
  { raw: "Utility & Sanitation", display: "Utility & Sanitation" },
  { raw: "Women and Child", display: "Women and Child" },
];

export function cleanNullableText(val: string | undefined | null): string | null {
  if (!val) return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.toLowerCase() === "null" || trimmed.toLowerCase() === "none") {
    return null;
  }
  return trimmed;
}

export function cleanRichText(val: string | undefined | null): string {
  const cleaned = cleanNullableText(val);
  if (!cleaned) return "";
  return cleaned
    .replace(/\r\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function cleanSchemeName(val: string | undefined | null): string {
  const cleaned = cleanNullableText(val) ?? "Untitled Scheme";
  return cleaned.replace(/\s+/g, " ").trim();
}

export function parseCategories(rawCategory: string | undefined | null): string[] {
  const cleaned = cleanNullableText(rawCategory);
  if (!cleaned) return [];

  const found: string[] = [];
  let remaining = cleaned;

  for (const entry of CANONICAL_CATEGORIES) {
    if (remaining.includes(entry.raw)) {
      if (!found.includes(entry.display)) {
        found.push(entry.display);
      }
      remaining = remaining.replaceAll(entry.raw, " ");
    }
  }

  // Fallback for any unexpected extra category fragments
  for (const part of remaining.split(",")) {
    const trimmed = part.trim();
    if (trimmed.length > 2 && !found.includes(trimmed)) {
      found.push(trimmed);
    }
  }

  return found;
}

export function parseBeneficiaryTypes(raw: string | undefined | null): string[] {
  const cleaned = cleanNullableText(raw);
  if (!cleaned) return [];
  return Array.from(
    new Set(
      cleaned
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && s.toLowerCase() !== "null")
    )
  );
}

export function parseJsonStringArray(raw: string | undefined | null): string[] {
  const cleaned = cleanNullableText(raw);
  if (!cleaned) return [];
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => String(item).trim())
        .filter((item) => item.length > 0);
    }
  } catch {
    // Fallback to comma split if malformed JSON
    return cleaned
      .replace(/^\[|\]$/g, "")
      .split(",")
      .map((s) => s.replace(/^["']|["']$/g, "").trim())
      .filter(Boolean);
  }
  return [];
}

export function parseOptionalInt(raw: string | undefined | null): number | null {
  const cleaned = cleanNullableText(raw);
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? Math.trunc(num) : null;
}

export function parseBooleanFlag(raw: string | undefined | null): boolean {
  if (!raw) return false;
  return raw.trim().toLowerCase() === "true";
}

export function parseApplicationMode(applicationProcess: string): string {
  const head = applicationProcess.slice(0, 120).toLowerCase();
  if (head.includes("online - via csc") || head.includes("via csc")) {
    return "Online - via CSC";
  }
  if (head.includes("[online]") || head.startsWith("online")) {
    return "Online";
  }
  if (head.includes("[offline]") || head.startsWith("offline")) {
    return "Offline";
  }
  return head.includes("online") ? "Online" : "Offline";
}

export function parseDocumentsRequired(rawDocs: string | undefined | null): string[] {
  const cleaned = cleanRichText(rawDocs);
  if (!cleaned) return [];
  const items = cleaned
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").trim())
    .filter((line) => line.length > 1 && line.toLowerCase() !== "null");
  return Array.from(new Set(items));
}

export function inferBenefitType(name: string, benefits: string, categories: string[]): string {
  const text = `${name} ${benefits}`.toLowerCase();
  const catText = categories.join(" ").toLowerCase();

  if (text.includes("scholarship") || text.includes("fellowship") || text.includes("stipend") || text.includes("tuition")) {
    return "Scholarship & Stipend";
  }
  if (text.includes("loan") || text.includes("credit") || text.includes("interest subvention") || text.includes("collateral")) {
    return "Loan & Credit";
  }
  if (text.includes("insurance") || text.includes("bima") || text.includes("mediclaim") || text.includes("health cover")) {
    return "Insurance & Health Cover";
  }
  if (text.includes("training") || text.includes("skill") || catText.includes("skills & employment")) {
    return "Skill & Training";
  }
  if (text.includes("subsidy") || text.includes("grant") || text.includes("equipment") || text.includes("toolkit")) {
    return "Subsidy & Grant";
  }
  if (text.includes("pension") || text.includes("₹") || text.includes("rs.") || text.includes("financial assistance") || text.includes("dbt")) {
    return "Cash / Financial Assistance";
  }
  return "Welfare / In-Kind";
}

export function inferStudentAndOccupations(
  name: string,
  description: string,
  eligibilityText: string,
  categories: string[]
): { isStudentScheme: boolean; occupationTags: string[] } {
  const text = `${name} ${description} ${eligibilityText}`.toLowerCase();
  const tags = new Set<string>();

  const isStudentScheme =
    /\b(student|scholarship|fellowship|matric|post-matric|pre-matric|college|university|schooling|phd|diploma|iti)\b/.test(
      text
    );
  if (isStudentScheme) {
    tags.add("Student");
  }
  if (/\b(farmer|agricultur|kisan|crop|irrigation|horticulture|cultivator|dairy)\b/.test(text)) {
    tags.add("Farmer");
  }
  if (/\b(fisherman|fishermen|fisherfolk|fisheries|fishing)\b/.test(text)) {
    tags.add("Fisherman");
  }
  if (/\b(artisan|weaver|handloom|handicraft|khadi|potter|carpenter|craftsman)\b/.test(text)) {
    tags.add("Artisan / Weaver");
  }
  if (/\b(entrepreneur|msme|startup|self-employed|self employment|micro enterprise|vendor|shopkeeper|business)\b/.test(text)) {
    tags.add("Entrepreneur / Self-Employed");
  }
  if (/\b(construction worker|labour|labor|daily wage|unorganized worker|unorganised worker|building worker|safai)\b/.test(text)) {
    tags.add("Worker / Labourer");
  }
  if (/\b(unemployed|job seeker|jobless|employment assistance|unemployment allowance)\b/.test(text)) {
    tags.add("Unemployed");
  }
  if (/\b(senior citizen|old age|elderly|widow|destitute)\b/.test(text)) {
    tags.add("Senior Citizen / Pensioner");
  }
  if (
    categories.some((c) => c === "Women and Child") ||
    /\b(pregnant|lactating|maternity|girl child|widow|mahila|women entrepreneur)\b/.test(text)
  ) {
    tags.add("Women / Girl Child");
  }

  return {
    isStudentScheme,
    occupationTags: Array.from(tags),
  };
}
