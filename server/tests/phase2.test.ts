import { afterAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { runCitizenChat } from "../src/services/chatService.js";
import {
  evaluateDocumentReadiness,
  getDigiLockerStatus,
  simulateDigiLockerConsent,
} from "../src/services/digilockerService.js";
import { parseUploadedDigiLockerFiles } from "../src/services/docParserService.js";
import { classifyCitizenQueryWithJev } from "../src/services/jevService.js";

describe("Phase 2: DigiLocker, Jev, and Gemini 4 Hydrogen", () => {
  afterAll(async () => {
    await pool.end();
  });

  it("parses DigiLocker XML & text certificates without leaking UID and flags expired income certificates", async () => {
    const fakeAadhaarXml = Buffer.from(
      `<OfflinePaperlessKyc><UidData uid="999988887777"><Poi dob="14-06-2004" gender="F"/><Poa state="Maharashtra" vtc="Village Baramati"/></UidData></OfflinePaperlessKyc>`,
      "utf-8"
    );
    const fakeIncomeText = Buffer.from(
      `INCOME CERTIFICATE\nState: Maharashtra\nAnnual Family Income: Rs. 1,60,000\nIssue Date: 05/01/2024\n`,
      "utf-8"
    );

    const res = await parseUploadedDigiLockerFiles([
      { originalname: "eaadhaar.xml", mimetype: "application/xml", buffer: fakeAadhaarXml },
      { originalname: "income_certificate.txt", mimetype: "text/plain", buffer: fakeIncomeText },
    ]);

    expect(res.extractedProfile.gender).toBe("female");
    expect(res.extractedProfile.state).toBe("Maharashtra");
    expect(res.extractedProfile.residence).toBe("rural");
    expect(res.extractedProfile.annualIncome).toBe(160000);
    expect(res.extractedProfile.age).toBeGreaterThanOrEqual(20);
    expect(res.verifiedDocTypes).toContain("AADHAAR");
    expect(res.verifiedDocTypes).toContain("INCOME_CERT");
    expect(res.warnings.length).toBeGreaterThan(0);
    expect(JSON.stringify(res)).not.toContain("999988887777");
  });

  it("computes DigiLocker Document Readiness and Simulator personas", () => {
    const status = getDigiLockerStatus();
    expect(status.authorizeUrl).toContain("digilocker.meripehchaan.gov.in");

    const sim = simulateDigiLockerConsent("student_sc_mh");
    expect(sim.extractedProfile.state).toBe("Maharashtra");
    expect(sim.extractedProfile.caste).toBe("SC");

    const readiness = evaluateDocumentReadiness(
      ["Aadhaar Card", "Caste Certificate", "Income Certificate", "Bank Passbook"],
      sim.verifiedDocTypes
    );
    expect(readiness?.readyCount).toBe(3);
    expect(readiness?.totalChecked).toBe(4);
    expect(readiness?.missingDocs).toEqual(["Bank Passbook"]);
  });

  it("routes citizen queries with OpenRouter TypeSafe Jev", async () => {
    const routing = await classifyCitizenQueryWithJev(
      "I am a 20 year old SC student in Maharashtra with 1.8 lakh income looking for scholarships",
      {}
    );
    expect(routing.enabled).toBe(true);
    expect(routing.fallbackUsed).toBe(false);
    expect(["eligibility_check", "scheme_search"]).toContain(routing.intent);
    expect(routing.mentionsProfileAttributesProb).toBeGreaterThan(0.5);
  }, 15_000);

  it("answers citizen queries via Gemini 4 Hydrogen with tool calling and DB grounding", async () => {
    const chatRes = await runCitizenChat({
      messages: [
        {
          role: "user",
          content:
            "I am a 20 year old SC female student in Maharashtra with family income 180000. Find scholarships for me.",
        },
      ],
      profile: {},
    });

    expect(chatRes.modelUsed).toBe("gemini-4-hydrogen");
    expect(chatRes.updatedProfile.state).toBe("Maharashtra");
    expect(chatRes.updatedProfile.caste).toBe("SC");
    expect(chatRes.recommendedSchemes.length).toBeGreaterThan(0);
    expect(chatRes.toolsUsed.length).toBeGreaterThan(0);
    expect(chatRes.reply.length).toBeGreaterThan(20);
  }, 35_000);
});
