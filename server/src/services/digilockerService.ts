import crypto from "node:crypto";
import { env } from "../config/env.js";
import { pool } from "../db/pool.js";
import {
  CanonicalDocType,
  DigiLockerExtractionResult,
  finalizeExtractionResult,
  parseUploadedDigiLockerFiles,
} from "./docParserService.js";

export interface DigiLockerStatus {
  mode: "official" | "simulator" | "upload";
  officialConfigured: boolean;
  authorizeUrl: string;
  redirectUri: string;
  officialStatusNote: string;
}

export interface SimulatorPersona {
  id: string;
  title: string;
  subtitle: string;
  documents: Array<{
    docType: CanonicalDocType;
    label: string;
    issuer: string;
    issueDate?: string;
    warning?: string;
    extractedFields: string[];
  }>;
  extractedProfile: DigiLockerExtractionResult["extractedProfile"];
  fieldSources: Record<string, string>;
}

const SIMULATOR_PERSONAS: Record<string, SimulatorPersona> = {
  student_sc_mh: {
    id: "student_sc_mh",
    title: "Priya Kamble — Engineering Student (Maharashtra)",
    subtitle: "e-Aadhaar + Caste Certificate + Income Certificate + Marksheet",
    documents: [
      {
        docType: "AADHAAR",
        label: "e-Aadhaar XML (UIDAI)",
        issuer: "Unique Identification Authority of India",
        extractedFields: ["Age: 20 yrs", "Gender: female", "State: Maharashtra", "Residence: rural"],
      },
      {
        docType: "CASTE_CERT",
        label: "Caste Certificate",
        issuer: "Revenue Department, Govt. of Maharashtra",
        extractedFields: ["Category: SC"],
      },
      {
        docType: "INCOME_CERT",
        label: "Income Certificate",
        issuer: "Tehsildar Office, Pune",
        issueDate: "15/05/2026",
        extractedFields: ["Annual Income: ₹1,80,000"],
      },
      {
        docType: "MARKSHEET",
        label: "HSC / Class XII Marksheet",
        issuer: "Maharashtra State Board / ABC ID",
        extractedFields: ["Student Status: Yes"],
      },
    ],
    extractedProfile: {
      age: 20,
      gender: "female",
      state: "Maharashtra",
      residence: "rural",
      caste: "SC",
      annualIncome: 180000,
      isStudent: true,
      disability: false,
      bpl: false,
    },
    fieldSources: {
      age: "e-Aadhaar XML",
      gender: "e-Aadhaar XML",
      state: "e-Aadhaar XML",
      residence: "e-Aadhaar XML",
      caste: "Caste Certificate",
      annualIncome: "Income Certificate",
      isStudent: "HSC Marksheet (ABC ID)",
    },
  },
  farmer_obc_up: {
    id: "farmer_obc_up",
    title: "Ramesh Yadav — Small Farmer (Uttar Pradesh)",
    subtitle: "e-Aadhaar + Ration Card (BPL) + OBC Certificate + Expired Income Cert",
    documents: [
      {
        docType: "AADHAAR",
        label: "e-Aadhaar XML (UIDAI)",
        issuer: "Unique Identification Authority of India",
        extractedFields: ["Age: 42 yrs", "Gender: male", "State: Uttar Pradesh", "Residence: rural"],
      },
      {
        docType: "RATION_CARD",
        label: "BPL Ration Card",
        issuer: "Food & Civil Supplies Dept, UP",
        extractedFields: ["BPL Status: Yes"],
      },
      {
        docType: "CASTE_CERT",
        label: "OBC Non-Creamy Layer Certificate",
        issuer: "e-District Uttar Pradesh",
        extractedFields: ["Category: OBC"],
      },
      {
        docType: "INCOME_CERT",
        label: "Income Certificate",
        issuer: "Tehsildar Office, Barabanki",
        issueDate: "10/06/2025",
        warning:
          "Income Certificate issued on 10/06/2025 (> 12 months ago) — renewal recommended before applying.",
        extractedFields: ["Annual Income: ₹95,000"],
      },
    ],
    extractedProfile: {
      age: 42,
      gender: "male",
      state: "Uttar Pradesh",
      residence: "rural",
      caste: "OBC",
      annualIncome: 95000,
      bpl: true,
      disability: false,
      isStudent: false,
    },
    fieldSources: {
      age: "e-Aadhaar XML",
      gender: "e-Aadhaar XML",
      state: "e-Aadhaar XML",
      residence: "e-Aadhaar XML",
      bpl: "BPL Ration Card",
      caste: "OBC Certificate",
      annualIncome: "Income Certificate",
    },
  },
  pwd_artisan_gj: {
    id: "pwd_artisan_gj",
    title: "Meena Parmar — Differently Abled Artisan (Gujarat)",
    subtitle: "e-Aadhaar + UDID Disability Card + PAN + Domicile Certificate",
    documents: [
      {
        docType: "AADHAAR",
        label: "e-Aadhaar XML (UIDAI)",
        issuer: "Unique Identification Authority of India",
        extractedFields: ["Age: 29 yrs", "Gender: female", "Residence: urban"],
      },
      {
        docType: "DOMICILE_CERT",
        label: "Domicile Certificate",
        issuer: "Digital Gujarat Portal",
        extractedFields: ["State: Gujarat"],
      },
      {
        docType: "UDID",
        label: "Unique Disability ID (UDID)",
        issuer: "Dept. of Empowerment of Persons with Disabilities",
        extractedFields: ["Differently Abled: Yes"],
      },
      {
        docType: "PAN",
        label: "PAN Verification Record",
        issuer: "Income Tax Department",
        extractedFields: ["Verified PAN Identity"],
      },
    ],
    extractedProfile: {
      age: 29,
      gender: "female",
      state: "Gujarat",
      residence: "urban",
      caste: "General",
      disability: true,
      bpl: false,
      isStudent: false,
    },
    fieldSources: {
      age: "e-Aadhaar XML",
      gender: "e-Aadhaar XML",
      residence: "e-Aadhaar XML",
      state: "Domicile Certificate",
      disability: "UDID Card",
    },
  },
};

export function getDigiLockerStatus(): DigiLockerStatus {
  const officialConfigured = Boolean(
    env.DIGILOCKER_CLIENT_ID && env.DIGILOCKER_CLIENT_SECRET
  );

  return {
    mode: env.DIGILOCKER_MODE,
    officialConfigured,
    authorizeUrl: env.DIGILOCKER_AUTHORIZE_URL,
    redirectUri: env.DIGILOCKER_REDIRECT_URI,
    officialStatusNote: officialConfigured
      ? "Official DigiLocker OAuth 2.0 + PKCE credentials are configured."
      : "Official DigiLocker OAuth 2.0 requires registered entity approval (CIN/GSTIN/NeGD review) on API Setu / DigiLocker Partners. Real DigiLocker PDF/XML Upload & Interactive OAuth Simulator are active for immediate use.",
  };
}

export function listSimulatorPersonas(): Array<Pick<SimulatorPersona, "id" | "title" | "subtitle">> {
  return Object.values(SIMULATOR_PERSONAS).map((p) => ({
    id: p.id,
    title: p.title,
    subtitle: p.subtitle,
  }));
}

export function simulateDigiLockerConsent(personaId: string): DigiLockerExtractionResult {
  const persona = SIMULATOR_PERSONAS[personaId] ?? SIMULATOR_PERSONAS.student_sc_mh;
  const warnings = persona.documents
    .map((d) => d.warning)
    .filter((w): w is string => Boolean(w));

  return finalizeExtractionResult(
    persona.extractedProfile,
    persona.documents.map((d) => d.docType),
    persona.documents.map((d) => ({
      fileName: `${d.docType.toLowerCase()}.xml`,
      docType: d.docType,
      label: d.label,
      extractedFields: d.extractedFields,
      issueDate: d.issueDate ?? null,
      warning: d.warning ?? null,
    })),
    warnings,
    persona.fieldSources
  );
}

function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export async function createOfficialOAuthRedirect(): Promise<{
  configured: boolean;
  authorizeRedirectUrl?: string;
  errorReason?: string;
}> {
  if (!env.DIGILOCKER_CLIENT_ID || !env.DIGILOCKER_CLIENT_SECRET) {
    return {
      configured: false,
      errorReason:
        "DIGILOCKER_CLIENT_ID and DIGILOCKER_CLIENT_SECRET are not configured. Official DigiLocker OAuth requires a registered entity partner account on API Setu / MeriPehchaan.",
    };
  }

  const state = crypto.randomBytes(24).toString("hex");
  const { codeVerifier, codeChallenge } = generatePkcePair();

  await pool.query(
    `DELETE FROM digilocker_oauth_states WHERE expires_at < NOW()`
  );
  await pool.query(
    `INSERT INTO digilocker_oauth_states (state, code_verifier, mode) VALUES ($1, $2, 'official')`,
    [state, codeVerifier]
  );

  const url = new URL(env.DIGILOCKER_AUTHORIZE_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", env.DIGILOCKER_CLIENT_ID);
  url.searchParams.set("redirect_uri", env.DIGILOCKER_REDIRECT_URI);
  url.searchParams.set("state", state);
  url.searchParams.set("code_challenge", codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");

  return {
    configured: true,
    authorizeRedirectUrl: url.toString(),
  };
}

export async function handleOfficialOAuthCallback(
  code: string,
  state: string
): Promise<DigiLockerExtractionResult> {
  if (!env.DIGILOCKER_CLIENT_ID || !env.DIGILOCKER_CLIENT_SECRET) {
    throw new Error("Official DigiLocker credentials are not configured.");
  }

  const stateRes = await pool.query<{ code_verifier: string }>(
    `DELETE FROM digilocker_oauth_states
     WHERE state = $1 AND expires_at > NOW()
     RETURNING code_verifier`,
    [state]
  );

  const row = stateRes.rows[0];
  if (!row) {
    throw new Error("Invalid or expired DigiLocker OAuth state.");
  }

  const tokenBody = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: env.DIGILOCKER_REDIRECT_URI,
    client_id: env.DIGILOCKER_CLIENT_ID,
    client_secret: env.DIGILOCKER_CLIENT_SECRET,
    code_verifier: row.code_verifier,
  });

  const tokenRes = await fetch(env.DIGILOCKER_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: tokenBody.toString(),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    throw new Error(`DigiLocker token exchange failed (${tokenRes.status}): ${errText.slice(0, 200)}`);
  }

  const tokenJson = (await tokenRes.json()) as { access_token?: string };
  if (!tokenJson.access_token) {
    throw new Error("DigiLocker token response missing access_token");
  }

  const authHeaders = { Authorization: `Bearer ${tokenJson.access_token}` };
  const filesToParse: Array<{ originalname: string; mimetype: string; buffer: Buffer }> = [];

  // 1. Fetch e-Aadhaar XML transiently
  const eaadhaarRes = await fetch(env.DIGILOCKER_EAADHAAR_URL, { headers: authHeaders });
  if (eaadhaarRes.ok) {
    const buf = Buffer.from(await eaadhaarRes.arrayBuffer());
    filesToParse.push({ originalname: "eaadhaar.xml", mimetype: "application/xml", buffer: buf });
  }

  // 2. Fetch issued files list & pull relevant certificates (Caste/Income/Domicile/UDID/Marksheet)
  const issuedRes = await fetch(env.DIGILOCKER_FILES_URL, { headers: authHeaders });
  if (issuedRes.ok) {
    const issuedJson = (await issuedRes.json()) as {
      items?: Array<{ uri?: string; doctype?: string; name?: string; mime?: string }>;
    };
    const relevantItems = (issuedJson.items ?? []).slice(0, 6);
    for (const item of relevantItems) {
      if (!item.uri) continue;
      const docUrl = `https://digilocker.meripehchaan.gov.in/public/oauth2/1/file/${encodeURIComponent(
        item.uri
      )}`;
      const docRes = await fetch(docUrl, { headers: authHeaders });
      if (docRes.ok) {
        const buf = Buffer.from(await docRes.arrayBuffer());
        const mime = item.mime || docRes.headers.get("content-type") || "application/pdf";
        const ext = mime.includes("xml") ? "xml" : "pdf";
        filesToParse.push({
          originalname: `${item.doctype || item.name || "doc"}.${ext}`,
          mimetype: mime,
          buffer: buf,
        });
      }
    }
  }

  return parseUploadedDigiLockerFiles(filesToParse);
}

const DOC_REQUIREMENT_PATTERNS: Array<{ docType: CanonicalDocType; label: string; regex: RegExp }> = [
  { docType: "AADHAAR", label: "Aadhaar Card", regex: /\baadhaar|aadhar|uidai\b/i },
  { docType: "PAN", label: "PAN Card", regex: /\bpan\s*card|permanent account number\b/i },
  { docType: "CASTE_CERT", label: "Caste Certificate", regex: /\bcaste|community|sc\/st|obc\s*certificate\b/i },
  { docType: "INCOME_CERT", label: "Income Certificate", regex: /\bincome\s*certificate|annual\s*income\b/i },
  { docType: "DOMICILE_CERT", label: "Domicile / Residence Certificate", regex: /\bdomicile|residence\s*certificate|nativity\b/i },
  { docType: "UDID", label: "Disability / UDID Certificate", regex: /\budid|disability\s*certificate|divyang\b/i },
  { docType: "RATION_CARD", label: "Ration Card / BPL Card", regex: /\bration\s*card|bpl\s*card|antyodaya\b/i },
  { docType: "MARKSHEET", label: "Marksheet / Academic Proof", regex: /\bmarksheet|marks\s*sheet|bonafide|degree|admission\b/i },
  { docType: "BANK_PASSBOOK", label: "Bank Passbook / Account", regex: /\bbank\s*passbook|bank\s*account|ifsc|cancelled\s*cheque\b/i },
];

export interface SchemeDocumentReadiness {
  totalChecked: number;
  readyCount: number;
  readyDocs: string[];
  missingDocs: string[];
}

export function evaluateDocumentReadiness(
  documentsRequired: string[],
  verifiedDocTypes: string[]
): SchemeDocumentReadiness | undefined {
  if (!verifiedDocTypes || verifiedDocTypes.length === 0 || documentsRequired.length === 0) {
    return undefined;
  }

  const verifiedSet = new Set(verifiedDocTypes);
  const readyDocs: string[] = [];
  const missingDocs: string[] = [];

  for (const docLine of documentsRequired.slice(0, 8)) {
    const matchedPattern = DOC_REQUIREMENT_PATTERNS.find((p) => p.regex.test(docLine));
    if (matchedPattern) {
      if (verifiedSet.has(matchedPattern.docType)) {
        readyDocs.push(docLine);
      } else {
        missingDocs.push(docLine);
      }
    } else {
      missingDocs.push(docLine);
    }
  }

  return {
    totalChecked: readyDocs.length + missingDocs.length,
    readyCount: readyDocs.length,
    readyDocs,
    missingDocs,
  };
}
