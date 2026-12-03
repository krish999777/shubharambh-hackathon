import { afterAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import {
  getUserBySessionToken,
  loginUser,
  registerUser,
  revokeSession,
} from "../src/services/authService.js";
import { runCitizenChat } from "../src/services/chatService.js";
import {
  addUserDocuments,
  compareSchemeDocuments,
  removeUserDocument,
  searchDocumentCatalog,
} from "../src/services/documentService.js";
import { matchEligibility } from "../src/services/eligibilityService.js";
import { classifyCitizenQueryWithJev } from "../src/services/jevService.js";
import { listSchemes } from "../src/services/schemeService.js";
import {
  getOrTranslateSchemeDetail,
  resolveEnglishSearchQuery,
} from "../src/services/translationService.js";

describe("Auth, Document Catalog, Eligibility Comparison, Jev & Gemini Hydrogen", () => {
  const testEmail = `test_${Date.now()}@example.com`;
  let createdUserId: number | null = null;

  afterAll(async () => {
    if (createdUserId !== null) {
      await pool.query(`DELETE FROM users WHERE id = $1`, [createdUserId]);
    }
    await pool.end();
  });

  it("registers, logs in, manages user documents, and compares scheme requirements", async () => {
    const reg = await registerUser({
      email: testEmail,
      password: "Password123!",
      fullName: "Test Citizen",
    });
    createdUserId = reg.user.id;
    expect(reg.token.length).toBeGreaterThan(20);

    const sessionUser = await getUserBySessionToken(reg.token);
    expect(sessionUser?.email).toBe(testEmail);

    await revokeSession(reg.token);
    expect(await getUserBySessionToken(reg.token)).toBeNull();

    const login = await loginUser({ email: testEmail, password: "Password123!" });
    expect(login.user.id).toBe(createdUserId);

    // Search live PostgreSQL document catalog
    const catalog = await searchDocumentCatalog({ q: "Aadhaar" });
    expect(catalog.canonical.some((d) => d.docKey === "aadhaar_card")).toBe(true);
    expect(catalog.schemeDocuments.length).toBeGreaterThan(0);

    // Add documents to user's saved wallet
    const added = await addUserDocuments(createdUserId, [
      { docKey: "aadhaar_card", docLabel: "Aadhaar Card" },
      { docKey: "income_certificate", docLabel: "Annual Family Income Certificate" },
    ]);
    expect(added.length).toBe(2);

    // Pure comparison check: splits inYourList vs notInYourList
    const comp = compareSchemeDocuments(
      ["Copy of Aadhaar Card", "Income Certificate", "Bank Passbook", "Bonafide Certificate"],
      added
    );
    expect(comp.haveCount).toBe(2);
    expect(comp.missingCount).toBe(2);
    expect(comp.inYourList.map((i) => i.requiredDoc)).toEqual([
      "Copy of Aadhaar Card",
      "Income Certificate",
    ]);
    expect(comp.notInYourList).toEqual(["Bank Passbook", "Bonafide Certificate"]);

    // Full eligibility match for logged-in user attaches documentComparison per scheme
    const matched = await matchEligibility(
      {
        age: 20,
        gender: "female",
        state: "Maharashtra",
        includeCentral: true,
        residence: "rural",
        caste: "SC",
        annualIncome: 180000,
        isStudent: true,
        onlyTailored: true,
        page: 1,
        limit: 5,
      },
      createdUserId
    );
    expect(matched.userDocumentsCount).toBe(2);
    expect(matched.items[0].documentComparison).toBeDefined();

    const afterRemove = await removeUserDocument(createdUserId, "income_certificate");
    expect(afterRemove.length).toBe(1);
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
    expect(chatRes.structuredOutput.shouldShowAllEligibleButton).toBe(true);
    expect(chatRes.structuredOutput.totalEligibleCount).toBeGreaterThan(0);
    expect(chatRes.structuredOutput.highlightedSchemes.length).toBeGreaterThan(0);
    expect(chatRes.recommendedSchemes.length).toBeGreaterThan(0);
    expect(chatRes.toolsUsed.length).toBeGreaterThan(0);
    expect(chatRes.reply.length).toBeGreaterThan(20);
  }, 35_000);

  it("supports Hindi search queries, scheme translation caching, and Marathi structured AI chat", async () => {
    const resolvedKw = await resolveEnglishSearchQuery("शेतकरी");
    expect(resolvedKw.toLowerCase()).toContain("farmer");

    const hiSearch = await listSchemes({
      q: "किसान",
      category: [],
      includeCentral: false,
      sort: "relevance",
      lang: "hi",
      page: 1,
      limit: 3,
    });
    expect(hiSearch.total).toBeGreaterThan(0);

    const sampleSlug = hiSearch.items[0].slug;
    const translatedDetail = await getOrTranslateSchemeDetail(sampleSlug, "hi");
    expect(translatedDetail).not.toBeNull();
    expect(/[\u0900-\u097F]/.test(translatedDetail!.name)).toBe(true);

    const marathiChat = await runCitizenChat({
      messages: [
        {
          role: "user",
          content: "मी महाराष्ट्रातील २० वर्षांची विद्यार्थिनी आहे. शिष्यवृत्ती सांगा.",
        },
      ],
      profile: {},
      language: "mr",
    });

    expect(/[\u0900-\u097F]/.test(marathiChat.structuredOutput.summaryMessage)).toBe(true);
    expect(marathiChat.structuredOutput.shouldShowAllEligibleButton).toBe(true);
    expect(marathiChat.recommendedSchemes.length).toBeGreaterThan(0);
    expect(/[\u0900-\u097F]/.test(marathiChat.recommendedSchemes[0].name)).toBe(true);
  }, 45_000);
});
