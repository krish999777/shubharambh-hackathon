import { XMLParser } from "fast-xml-parser";
import { PDFParse } from "pdf-parse";

export type CanonicalDocType =
  | "AADHAAR"
  | "PAN"
  | "CASTE_CERT"
  | "INCOME_CERT"
  | "DOMICILE_CERT"
  | "UDID"
  | "RATION_CARD"
  | "MARKSHEET"
  | "BANK_PASSBOOK";

export interface ExtractedProfileFields {
  age?: number;
  gender?: "male" | "female" | "transgender";
  state?: string;
  residence?: "rural" | "urban";
  caste?: "General" | "OBC" | "SC" | "ST";
  annualIncome?: number;
  disability?: boolean;
  bpl?: boolean;
  isStudent?: boolean;
}

export interface ParsedDocumentSummary {
  fileName: string;
  docType: CanonicalDocType | "OTHER";
  label: string;
  extractedFields: string[];
  issueDate?: string | null;
  warning?: string | null;
}

export interface DigiLockerExtractionResult {
  extractedProfile: ExtractedProfileFields;
  verifiedDocTypes: CanonicalDocType[];
  documents: ParsedDocumentSummary[];
  warnings: string[];
  missingSuggestedFields: string[];
  fieldSources: Record<string, string>;
}

const INDIAN_STATES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra & Nagar Haveli and Daman & Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

function computeAgeFromDob(dobStr: string): number | undefined {
  const cleaned = dobStr.trim();
  let year: number | undefined;
  let month = 1;
  let day = 1;

  const dmy = cleaned.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  const ymd = cleaned.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  const yearOnly = cleaned.match(/^\b(19\d{2}|20[0-2]\d)\b$/);

  if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
  } else if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else if (yearOnly) {
    year = Number(yearOnly[1]);
  }

  if (!year || year < 1900 || year > new Date().getFullYear()) return undefined;
  const now = new Date();
  let age = now.getFullYear() - year;
  if (now.getMonth() + 1 < month || (now.getMonth() + 1 === month && now.getDate() < day)) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : undefined;
}

function matchStateName(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const state of INDIAN_STATES) {
    if (lower.includes(state.toLowerCase())) {
      return state;
    }
  }
  if (/\bnct of delhi|new delhi\b/i.test(text)) return "Delhi";
  if (/\borissa\b/i.test(text)) return "Odisha";
  return undefined;
}

function parseGender(val: string): "male" | "female" | "transgender" | undefined {
  const v = val.trim().toLowerCase();
  if (v === "f" || v.includes("female")) return "female";
  if (v === "m" || v.includes("male")) return "male";
  if (v === "t" || v.includes("transgender")) return "transgender";
  return undefined;
}

function parseIssueDateAndCheckExpiry(text: string): {
  issueDate: string | null;
  expiredWarning: string | null;
} {
  const match = text.match(
    /(?:issue\s*date|issued\s*on|date\s*of\s*issue|date)\s*[:\-]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2})/i
  );
  if (!match) return { issueDate: null, expiredWarning: null };

  const raw = match[1];
  const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  const ymd = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  let dt: Date | null = null;
  if (dmy) {
    dt = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
  } else if (ymd) {
    dt = new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3]));
  }
  if (!dt || Number.isNaN(dt.getTime())) {
    return { issueDate: raw, expiredWarning: null };
  }

  const ageDays = (Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24);
  if (ageDays > 365) {
    return {
      issueDate: raw,
      expiredWarning: `Certificate issued on ${raw} (> 12 months ago) — many states require annual Income Certificate renewal.`,
    };
  }
  return { issueDate: raw, expiredWarning: null };
}

function extractFromText(
  fileName: string,
  text: string
): {
  profile: ExtractedProfileFields;
  summary: ParsedDocumentSummary;
} {
  const lower = `${fileName} ${text}`.toLowerCase();
  const profile: ExtractedProfileFields = {};
  const extractedFields: string[] = [];

  let docType: CanonicalDocType | "OTHER" = "OTHER";
  let label = "Uploaded Document";

  if (lower.includes("aadhaar") || lower.includes("uidai") || lower.includes("eaadhaar")) {
    docType = "AADHAAR";
    label = "Aadhaar / e-Aadhaar";
  } else if (lower.includes("caste") || lower.includes("community certificate") || lower.includes("जाति")) {
    docType = "CASTE_CERT";
    label = "Caste Certificate";
  } else if (lower.includes("income") || lower.includes("आय प्रमाण")) {
    docType = "INCOME_CERT";
    label = "Income Certificate";
  } else if (lower.includes("domicile") || lower.includes("residence certificate") || lower.includes("निवास")) {
    docType = "DOMICILE_CERT";
    label = "Domicile Certificate";
  } else if (lower.includes("udid") || lower.includes("disability certificate")) {
    docType = "UDID";
    label = "UDID / Disability Card";
  } else if (lower.includes("ration") || lower.includes("antyodaya") || lower.includes("bpl")) {
    docType = "RATION_CARD";
    label = "Ration Card";
  } else if (
    lower.includes("marksheet") ||
    lower.includes("marks statement") ||
    lower.includes("academic bank") ||
    lower.includes("cbse") ||
    lower.includes("university")
  ) {
    docType = "MARKSHEET";
    label = "Academic Marksheet / ABC ID";
  } else if (lower.includes("permanent account number") || lower.includes("income tax department") || /\bpan\b/.test(lower)) {
    docType = "PAN";
    label = "PAN Card";
  } else if (lower.includes("passbook") || lower.includes("ifsc")) {
    docType = "BANK_PASSBOOK";
    label = "Bank Passbook";
  }

  // DOB / Age
  const dobMatch = text.match(
    /(?:dob|date\s*of\s*birth|birth\s*date|year\s*of\s*birth|yob)\s*[:\-]?\s*(\d{1,2}[-/]\d{1,2}[-/]\d{4}|\d{4}[-/]\d{1,2}[-/]\d{1,2}|19\d{2}|20[0-2]\d)/i
  );
  if (dobMatch) {
    const age = computeAgeFromDob(dobMatch[1]);
    if (age !== undefined) {
      profile.age = age;
      extractedFields.push(`Age: ${age} yrs`);
    }
  }

  // Gender
  const genderMatch = text.match(/(?:gender|sex)\s*[:\-]?\s*(female|male|transgender|\b[fmp]\b)/i);
  if (genderMatch) {
    const g = parseGender(genderMatch[1]);
    if (g) {
      profile.gender = g;
      extractedFields.push(`Gender: ${g}`);
    }
  } else if (/\bfemale\b/i.test(text)) {
    profile.gender = "female";
    extractedFields.push("Gender: female");
  } else if (/\bmale\b/i.test(text)) {
    profile.gender = "male";
    extractedFields.push("Gender: male");
  }

  // State
  const state = matchStateName(text);
  if (state) {
    profile.state = state;
    extractedFields.push(`State: ${state}`);
  }

  // Residence rural vs urban hint
  if (/\b(gram panchayat|tehsil|taluka|village|rural)\b/i.test(text)) {
    profile.residence = "rural";
    extractedFields.push("Residence: rural");
  } else if (/\b(municipal|nagar nigam|urban|metropolitan)\b/i.test(text)) {
    profile.residence = "urban";
    extractedFields.push("Residence: urban");
  }

  // Caste Category
  if (/\b(scheduled tribe|st\s*category|\bst\b)\b/i.test(text) && docType === "CASTE_CERT") {
    profile.caste = "ST";
    extractedFields.push("Category: ST");
  } else if (/\b(scheduled caste|sc\s*category|\bsc\b)\b/i.test(text) && docType === "CASTE_CERT") {
    profile.caste = "SC";
    extractedFields.push("Category: SC");
  } else if (/\b(other backward class|obc|sebc)\b/i.test(text)) {
    profile.caste = "OBC";
    extractedFields.push("Category: OBC");
  } else if (/\b(scheduled caste)\b/i.test(text)) {
    profile.caste = "SC";
    extractedFields.push("Category: SC");
  } else if (/\b(scheduled tribe)\b/i.test(text)) {
    profile.caste = "ST";
    extractedFields.push("Category: ST");
  }

  // Annual Income
  const incomeMatch = text.match(
    /(?:annual\s*(?:family)?\s*income|total\s*income|income)\s*(?:is|of|:|-)?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d+)?)\s*(lakh|lac)?/i
  );
  if (incomeMatch) {
    const rawNum = Number(incomeMatch[1].replace(/,/g, ""));
    if (Number.isFinite(rawNum) && rawNum > 0) {
      const amount = incomeMatch[2] ? Math.round(rawNum * 100_000) : Math.round(rawNum);
      profile.annualIncome = amount;
      extractedFields.push(`Annual Income: ₹${amount.toLocaleString("en-IN")}`);
    }
  }

  // Disability
  if (docType === "UDID" || /\b(disability|differently abled|benchmark disability)\b/i.test(text)) {
    profile.disability = true;
    extractedFields.push("Differently Abled: Yes");
  }

  // BPL
  if (/\b(bpl|below poverty line|antyodaya|aay)\b/i.test(text)) {
    profile.bpl = true;
    extractedFields.push("BPL: Yes");
  }

  // Student
  if (docType === "MARKSHEET") {
    profile.isStudent = true;
    extractedFields.push("Student / Education Document");
  }

  let issueDate: string | null = null;
  let warning: string | null = null;
  if (docType === "INCOME_CERT") {
    const dateInfo = parseIssueDateAndCheckExpiry(text);
    issueDate = dateInfo.issueDate;
    warning = dateInfo.expiredWarning;
  }

  return {
    profile,
    summary: {
      fileName,
      docType,
      label,
      extractedFields,
      issueDate,
      warning,
    },
  };
}

function flattenObjectValues(obj: unknown, collector: string[] = []): string[] {
  if (obj === null || obj === undefined) return collector;
  if (typeof obj === "string" || typeof obj === "number" || typeof obj === "boolean") {
    collector.push(String(obj));
    return collector;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) flattenObjectValues(item, collector);
    return collector;
  }
  if (typeof obj === "object") {
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      const lowerKey = k.toLowerCase();
      if (
        (lowerKey === "uid" || lowerKey.includes("aadhaarno") || lowerKey === "referenceid") &&
        typeof v !== "object"
      ) {
        // Never include raw Aadhaar UID numbers in flattened extraction text
        continue;
      }
      collector.push(k);
      flattenObjectValues(v, collector);
    }
  }
  return collector;
}

/**
 * Ephemeral in-memory parser for DigiLocker XMLs and PDFs.
 * Raw files and Aadhaar numbers are discarded immediately after field extraction.
 */
export async function parseUploadedDigiLockerFiles(
  files: Array<{ originalname: string; mimetype: string; buffer: Buffer }>
): Promise<DigiLockerExtractionResult> {
  const mergedProfile: ExtractedProfileFields = {};
  const verifiedDocSet = new Set<CanonicalDocType>();
  const documents: ParsedDocumentSummary[] = [];
  const warnings: string[] = [];
  const fieldSources: Record<string, string> = {};

  const xmlParser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "",
  });

  for (const file of files) {
    const lowerName = file.originalname.toLowerCase();
    let extractedText = "";

    if (lowerName.endsWith(".xml") || file.mimetype.includes("xml")) {
      const xmlStr = file.buffer.toString("utf-8");
      const parsedObj = xmlParser.parse(xmlStr) as Record<string, unknown>;
      extractedText = flattenObjectValues(parsedObj).join(" ");
    } else if (lowerName.endsWith(".pdf") || file.mimetype.includes("pdf")) {
      const pdfParser = new PDFParse({ data: file.buffer });
      try {
        const pdfData = await pdfParser.getText();
        extractedText = pdfData.text || "";
      } finally {
        await pdfParser.destroy();
      }
    } else {
      extractedText = file.buffer.toString("utf-8");
    }

    const { profile, summary } = extractFromText(file.originalname, extractedText);

    if (summary.docType !== "OTHER") {
      verifiedDocSet.add(summary.docType);
    }
    if (summary.warning) {
      warnings.push(`${summary.label}: ${summary.warning}`);
    }

    const assignIfPresent = <K extends keyof ExtractedProfileFields>(key: K) => {
      const val = profile[key];
      if (val !== undefined) {
        mergedProfile[key] = val;
        fieldSources[String(key)] = summary.label;
      }
    };

    assignIfPresent("age");
    assignIfPresent("gender");
    assignIfPresent("state");
    assignIfPresent("residence");
    assignIfPresent("caste");
    assignIfPresent("annualIncome");
    assignIfPresent("disability");
    assignIfPresent("bpl");
    assignIfPresent("isStudent");

    documents.push(summary);
  }

  return finalizeExtractionResult(mergedProfile, Array.from(verifiedDocSet), documents, warnings, fieldSources);
}

export function finalizeExtractionResult(
  extractedProfile: ExtractedProfileFields,
  verifiedDocTypes: CanonicalDocType[],
  documents: ParsedDocumentSummary[],
  warnings: string[],
  fieldSources: Record<string, string>
): DigiLockerExtractionResult {
  const missingSuggestedFields: string[] = [];
  if (extractedProfile.age === undefined) missingSuggestedFields.push("Age");
  if (!extractedProfile.gender) missingSuggestedFields.push("Gender");
  if (!extractedProfile.state) missingSuggestedFields.push("State / UT");
  if (!extractedProfile.caste) missingSuggestedFields.push("Social Category (General/OBC/SC/ST)");
  if (extractedProfile.annualIncome === undefined) missingSuggestedFields.push("Annual Family Income");
  missingSuggestedFields.push("Current Occupation / Employment Status");

  return {
    extractedProfile,
    verifiedDocTypes,
    documents,
    warnings,
    missingSuggestedFields,
    fieldSources,
  };
}
