import { pool } from "../db/pool.js";
import { resolveEnglishSearchQuery } from "./translationService.js";

export interface CatalogDocumentItem {
  docKey: string;
  label: string;
  category: string;
  description: string;
  schemesCount: number;
  isCanonical: boolean;
}

export interface UserDocumentItem {
  id: number;
  docKey: string;
  docLabel: string;
  isCustom: boolean;
  createdAt: string;
}

export interface SchemeDocumentComparison {
  totalRequired: number;
  haveCount: number;
  missingCount: number;
  inYourList: Array<{ requiredDoc: string; matchedUserDoc: string }>;
  notInYourList: string[];
}

interface CanonicalDocDef {
  docKey: string;
  label: string;
  category: string;
  description: string;
  patterns: RegExp[];
}

export const MASTER_DOCUMENT_CATALOG: CanonicalDocDef[] = [
  {
    docKey: "aadhaar_card",
    label: "Aadhaar Card",
    category: "Identity & Address",
    description: "UIDAI 12-digit biometric identity & address proof",
    patterns: [/\baadhaar|aadhar|uidai|e-?aadhaar|identity\s*proof|proof\s*of\s*identity\b/i],
  },
  {
    docKey: "pan_card",
    label: "PAN Card",
    category: "Identity & Address",
    description: "Income Tax Permanent Account Number",
    patterns: [/\bpan\s*card|permanent\s*account\s*number|\bpan\b/i],
  },
  {
    docKey: "voter_id",
    label: "Voter ID Card (EPIC)",
    category: "Identity & Address",
    description: "Election Commission photo identity card",
    patterns: [/\bvoter\s*id|epic\s*card|electoral\s*photo\b/i],
  },
  {
    docKey: "driving_licence",
    label: "Driving Licence",
    category: "Identity & Address",
    description: "Valid motor vehicle driving licence",
    patterns: [/\bdriving\s*licen[cs]e\b/i],
  },
  {
    docKey: "passport",
    label: "Passport",
    category: "Identity & Address",
    description: "Indian Passport (identity, DOB & address proof)",
    patterns: [/\bpassport\b(?!.*size)/i],
  },
  {
    docKey: "domicile_certificate",
    label: "Domicile / Residence Certificate",
    category: "Identity & Address",
    description: "State/Tehsil issued residence & domicile proof",
    patterns: [
      /\bdomicile|nativity|residence\s*certificate|proof\s*of\s*residence|address\s*proof|residential\s*certificate\b/i,
    ],
  },
  {
    docKey: "birth_certificate",
    label: "Birth Certificate / Proof of Age",
    category: "Identity & Address",
    description: "Municipal / Gram Panchayat birth record or age proof",
    patterns: [/\bbirth\s*certificate|proof\s*of\s*age|age\s*proof|date\s*of\s*birth\b/i],
  },
  {
    docKey: "utility_bill",
    label: "Electricity / Water / Gas Bill",
    category: "Identity & Address",
    description: "Recent household utility bill as address proof",
    patterns: [/\belectricity\s*bill|water\s*bill|utility\s*bill|gas\s*bill\b/i],
  },
  {
    docKey: "passport_photo",
    label: "Passport-Size Photograph",
    category: "Identity & Address",
    description: "Recent colour passport photographs of applicant",
    patterns: [/\bpassport[-\s]*size\s*photo|photograph\b/i],
  },
  {
    docKey: "caste_certificate",
    label: "Caste / Community Certificate (SC/ST/OBC)",
    category: "Income & Category",
    description: "Authorized SC, ST, OBC, or PVTG community certificate",
    patterns: [/\bcaste\s*certificate|community\s*certificate|sc\/st|obc\s*certificate|non-creamy\b/i],
  },
  {
    docKey: "income_certificate",
    label: "Annual Family Income Certificate",
    category: "Income & Category",
    description: "Revenue/Tehsildar issued annual household income certificate",
    patterns: [/\bincome\s*certificate|annual\s*income|family\s*income\s*proof\b/i],
  },
  {
    docKey: "bpl_card",
    label: "BPL / Antyodaya Card",
    category: "Income & Category",
    description: "Below Poverty Line / Antyodaya Anna Yojana card",
    patterns: [/\bbpl\b|below\s*poverty\s*line|antyodaya|\baay\b/i],
  },
  {
    docKey: "ews_certificate",
    label: "EWS (Economically Weaker Section) Certificate",
    category: "Income & Category",
    description: "Income & Asset certificate for EWS category",
    patterns: [/\bews\s*certificate|economically\s*weaker\b/i],
  },
  {
    docKey: "minority_certificate",
    label: "Minority Community Certificate",
    category: "Income & Category",
    description: "Proof/self-declaration of notified minority community",
    patterns: [/\bminority\s*certificate|minority\s*community\b/i],
  },
  {
    docKey: "ration_card",
    label: "Ration Card",
    category: "Family & State IDs",
    description: "State Food & Civil Supplies family ration card",
    patterns: [/\bration\s*card\b/i],
  },
  {
    docKey: "samagra_id",
    label: "Samagra ID / Parivar ID",
    category: "Family & State IDs",
    description: "Madhya Pradesh Samagra / state family portal ID",
    patterns: [/\bsamagra\s*id\b/i],
  },
  {
    docKey: "jan_aadhaar",
    label: "Jan Aadhaar / Family ID (PPP)",
    category: "Family & State IDs",
    description: "Rajasthan Jan Aadhaar or Haryana Parivar Pehchan Patra",
    patterns: [/\bjan\s*aadhaar|parivar\s*pehchan|family\s*id\b/i],
  },
  {
    docKey: "marriage_certificate",
    label: "Marriage Certificate",
    category: "Family & State IDs",
    description: "Official marriage registration certificate",
    patterns: [/\bmarriage\s*certificate|proof\s*of\s*marriage\b/i],
  },
  {
    docKey: "death_certificate",
    label: "Death Certificate (Spouse / Breadwinner)",
    category: "Family & State IDs",
    description: "Required for widow, orphan, or ex-gratia relief schemes",
    patterns: [/\bdeath\s*certificate\b/i],
  },
  {
    docKey: "bank_passbook",
    label: "Bank Passbook / Account Details / Cancelled Cheque",
    category: "Banking & Financial",
    description: "Aadhaar-seeded bank passbook, IFSC & account details for DBT",
    patterns: [
      /\bbank\s*pass\s*book|bank\s*account|cancelled\s*cheque|bank\s*statement|ifsc|dbt\s*account\b/i,
    ],
  },
  {
    docKey: "marksheet_education",
    label: "Academic Marksheets & Qualification Certificates",
    category: "Education & Student",
    description: "10th, 12th, ITI, Diploma, UG or PG marksheets/degrees",
    patterns: [
      /\bmark\s*sheet|marksheet|educational\s*qualification|passing\s*certificate|10th|12th|degree\s*certificate\b/i,
    ],
  },
  {
    docKey: "bonafide_student_id",
    label: "Bonafide Student Certificate / School-College ID",
    category: "Education & Student",
    description: "Current institution enrollment proof or student ID card",
    patterns: [/\bbonafide|student\s*id|school\s*id|college\s*id|enrollment\b/i],
  },
  {
    docKey: "fee_receipt",
    label: "Tuition Fee Receipt / Admission Letter",
    category: "Education & Student",
    description: "Official admission offer or fee payment receipt",
    patterns: [/\bfee\s*receipt|admission\s*letter|tuition\s*fee\b/i],
  },
  {
    docKey: "land_record",
    label: "Land Ownership Records (Khasra / Khatauni / 7/12)",
    category: "Agriculture & Land",
    description: "Revenue land extract, RoR, or patta documents",
    patterns: [/\bland\s*record|khasra|khatauni|7\/12|ror\b|land\s*holding|jamabandi|patta\b/i],
  },
  {
    docKey: "farmer_id",
    label: "Farmer Registration / Kisan Credit Card",
    category: "Agriculture & Land",
    description: "State farmer registry ID or KCC passbook",
    patterns: [/\bfarmer\s*id|kisan\s*card|kisan\s*credit|krishi\s*card|pm-?kisan\b/i],
  },
  {
    docKey: "labour_eshram_card",
    label: "e-Shram / Labour / BOCW Worker Card",
    category: "Employment & Business",
    description: "Unorganized worker, construction worker, or artisan registration",
    patterns: [/\be-?shram|labour\s*card|labor\s*card|bocw|worker\s*id|artisan\s*card\b/i],
  },
  {
    docKey: "msme_udyam",
    label: "MSME / Udyam Registration & Business Plan",
    category: "Employment & Business",
    description: "Udyam certificate, GSTIN, or project report for business loans",
    patterns: [/\budyam|msme\s*registration|business\s*plan|project\s*report|gst\b/i],
  },
  {
    docKey: "udid_disability",
    label: "UDID Card / Disability Certificate",
    category: "Health & Special Criteria",
    description: "Medical board disability percentage certificate or UDID",
    patterns: [/\budid|disability\s*certificate|divyang|medical\s*board\s*certificate\b/i],
  },
  {
    docKey: "medical_certificate",
    label: "Medical / Hospital Records & Prescriptions",
    category: "Health & Special Criteria",
    description: "Doctor diagnosis, discharge summary, or pregnancy/ANC card",
    patterns: [/\bmedical\s*certificate|doctor|hospital|mcp\s*card|discharge\b/i],
  },
  {
    docKey: "mobile_email",
    label: "Active Mobile Number & Email ID",
    category: "Identity & Address",
    description: "OTP-linked mobile number for portal registration",
    patterns: [/\bmobile\s*number|phone\s*number|email\s*id\b/i],
  },
  {
    docKey: "self_declaration",
    label: "Self-Declaration / Affidavit",
    category: "Health & Special Criteria",
    description: "Signed undertaking or notarized affidavit where required",
    patterns: [/\bself[-\s]*declaration|affidavit|undertaking\b/i],
  },
];

const CANONICAL_BY_KEY = new Map(MASTER_DOCUMENT_CATALOG.map((d) => [d.docKey, d]));

let cachedCanonicalCounts: Map<string, number> | null = null;

async function getCanonicalCounts(): Promise<Map<string, number>> {
  if (cachedCanonicalCounts) return cachedCanonicalCounts;

  const { rows } = await pool.query<{ docs: string[] }>(
    `SELECT documents_required AS docs FROM schemes WHERE cardinality(documents_required) > 0`
  );

  const counts = new Map<string, number>();
  for (const def of MASTER_DOCUMENT_CATALOG) counts.set(def.docKey, 0);

  for (const row of rows) {
    const joined = (row.docs ?? []).join(" \n ");
    for (const def of MASTER_DOCUMENT_CATALOG) {
      if (def.patterns.some((re) => re.test(joined))) {
        counts.set(def.docKey, (counts.get(def.docKey) ?? 0) + 1);
      }
    }
  }

  cachedCanonicalCounts = counts;
  return counts;
}

export async function searchDocumentCatalog(opts: {
  q?: string;
  category?: string;
}): Promise<{
  canonical: CatalogDocumentItem[];
  schemeDocuments: CatalogDocumentItem[];
  categories: string[];
}> {
  const counts = await getCanonicalCounts();
  const resolvedQ = opts.q ? await resolveEnglishSearchQuery(opts.q) : "";
  const qLower = resolvedQ.trim().toLowerCase();
  const catFilter = (opts.category ?? "").trim();

  const categories = Array.from(
    new Set(MASTER_DOCUMENT_CATALOG.map((d) => d.category))
  );

  const canonical = MASTER_DOCUMENT_CATALOG.filter((def) => {
    if (catFilter && def.category !== catFilter) return false;
    if (!qLower) return true;
    return (
      def.label.toLowerCase().includes(qLower) ||
      def.description.toLowerCase().includes(qLower) ||
      def.category.toLowerCase().includes(qLower)
    );
  })
    .map((def) => ({
      docKey: def.docKey,
      label: def.label,
      category: def.category,
      description: def.description,
      schemesCount: counts.get(def.docKey) ?? 0,
      isCanonical: true,
    }))
    .sort((a, b) => b.schemesCount - a.schemesCount);

  // Pull real scheme-specific distinct document lines from PostgreSQL
  let schemeDocuments: CatalogDocumentItem[] = [];
  if (qLower.length >= 2) {
    const { rows } = await pool.query<{ doc: string; scheme_count: string }>(
      `SELECT doc, COUNT(*)::text AS scheme_count
       FROM (
         SELECT DISTINCT id, TRIM(REGEXP_REPLACE(d, '\s+', ' ', 'g')) AS doc
         FROM schemes, UNNEST(documents_required) AS d
       ) t
       WHERE LENGTH(doc) BETWEEN 3 AND 90
         AND LOWER(doc) LIKE '%' || $1 || '%'
       GROUP BY doc
       ORDER BY COUNT(*) DESC, doc ASC
       LIMIT 40`,
      [qLower]
    );

    schemeDocuments = rows.map((r) => ({
      docKey: `raw:${r.doc.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`,
      label: r.doc.replace(/\.$/, ""),
      category: "From Live Scheme Requirements",
      description: "Exact document requirement listed in government schemes",
      schemesCount: Number.parseInt(r.scheme_count, 10),
      isCanonical: false,
    }));
  } else {
    const { rows } = await pool.query<{ doc: string; scheme_count: string }>(
      `SELECT doc, COUNT(*)::text AS scheme_count
       FROM (
         SELECT DISTINCT id, TRIM(REGEXP_REPLACE(d, '\s+', ' ', 'g')) AS doc
         FROM schemes, UNNEST(documents_required) AS d
       ) t
       WHERE LENGTH(doc) BETWEEN 4 AND 70
       GROUP BY doc
       ORDER BY COUNT(*) DESC
       LIMIT 35`
    );

    schemeDocuments = rows.map((r) => ({
      docKey: `raw:${r.doc.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`,
      label: r.doc.replace(/\.$/, ""),
      category: "Top Scheme Requirements",
      description: "Frequently requested across myScheme portal",
      schemesCount: Number.parseInt(r.scheme_count, 10),
      isCanonical: false,
    }));
  }

  return { canonical, schemeDocuments, categories };
}

export async function getUserDocuments(userId: number): Promise<UserDocumentItem[]> {
  const { rows } = await pool.query<{
    id: number;
    doc_key: string;
    doc_label: string;
    is_custom: boolean;
    created_at: string;
  }>(
    `SELECT id, doc_key, doc_label, is_custom, created_at
     FROM user_documents
     WHERE user_id = $1
     ORDER BY created_at DESC, id DESC`,
    [userId]
  );

  return rows.map((r) => ({
    id: r.id,
    docKey: r.doc_key,
    docLabel: r.doc_label,
    isCustom: r.is_custom,
    createdAt: r.created_at,
  }));
}

export async function addUserDocuments(
  userId: number,
  docs: Array<{ docKey: string; docLabel: string; isCustom?: boolean }>
): Promise<UserDocumentItem[]> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const d of docs) {
      await client.query(
        `INSERT INTO user_documents (user_id, doc_key, doc_label, is_custom)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (user_id, doc_key) DO UPDATE SET doc_label = EXCLUDED.doc_label`,
        [userId, d.docKey.trim(), d.docLabel.trim(), Boolean(d.isCustom)]
      );
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }

  return getUserDocuments(userId);
}

export async function removeUserDocument(
  userId: number,
  docKey: string
): Promise<UserDocumentItem[]> {
  await pool.query(
    `DELETE FROM user_documents WHERE user_id = $1 AND doc_key = $2`,
    [userId, docKey]
  );
  return getUserDocuments(userId);
}

function normalizeForCompare(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compares a scheme's required documents against a logged-in user's saved document list,
 * splitting cleanly into `inYourList` (already owned) vs `notInYourList` (still needed).
 */
export function compareSchemeDocuments(
  documentsRequired: string[],
  userDocs: UserDocumentItem[]
): SchemeDocumentComparison {
  const cleanRequired = documentsRequired
    .map((d) => d.trim())
    .filter((d) => d.length > 1);

  if (cleanRequired.length === 0) {
    return {
      totalRequired: 0,
      haveCount: 0,
      missingCount: 0,
      inYourList: [],
      notInYourList: [],
    };
  }

  const inYourList: Array<{ requiredDoc: string; matchedUserDoc: string }> = [];
  const notInYourList: string[] = [];

  for (const reqDoc of cleanRequired) {
    let matchedUserLabel: string | null = null;
    const reqNorm = normalizeForCompare(reqDoc);

    // 1. Check canonical aliases for every document the user owns
    for (const uDoc of userDocs) {
      const canonicalDef = CANONICAL_BY_KEY.get(uDoc.docKey);
      if (canonicalDef && canonicalDef.patterns.some((re) => re.test(reqDoc))) {
        matchedUserLabel = uDoc.docLabel;
        break;
      }

      // 2. Direct / substring match for custom or raw scheme documents
      const uNorm = normalizeForCompare(uDoc.docLabel);
      if (uNorm.length >= 3 && (reqNorm.includes(uNorm) || uNorm.includes(reqNorm))) {
        matchedUserLabel = uDoc.docLabel;
        break;
      }
    }

    if (matchedUserLabel) {
      inYourList.push({ requiredDoc: reqDoc, matchedUserDoc: matchedUserLabel });
    } else {
      notInYourList.push(reqDoc);
    }
  }

  return {
    totalRequired: cleanRequired.length,
    haveCount: inYourList.length,
    missingCount: notInYourList.length,
    inYourList,
    notInYourList,
  };
}
