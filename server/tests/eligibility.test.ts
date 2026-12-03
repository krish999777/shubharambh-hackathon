import { afterAll, describe, expect, it } from "vitest";
import { pool } from "../src/db/pool.js";
import { buildMatchReasons, matchEligibility } from "../src/services/eligibilityService.js";
import { getFacets, getSchemeBySlug, listSchemes } from "../src/services/schemeService.js";
import { SchemeSummary } from "../src/types/scheme.js";

const mockScheme: SchemeSummary = {
  id: 1,
  slug: "test-maharashtra-scholarship",
  name: "Maharashtra Post-Matric Scholarship",
  description: "Scholarship for SC students",
  ministry: null,
  department: "Social Justice",
  level: "State/ UT",
  state: "Maharashtra",
  categories: ["Education & Learning"],
  beneficiaryTypes: ["Individual"],
  applicationMode: "Online",
  benefitType: "Scholarship / Fellowship",
  occupationTags: ["Student"],
  isStudentScheme: true,
  applyUrl: "https://mahadbt.maharashtra.gov.in",
  officialUrl: "https://www.myscheme.gov.in/schemes/test-maharashtra-scholarship",
  eligibilitySummary: {
    ageMin: 16,
    ageMax: 25,
    gender: "female",
    caste: ["SC", "ST"],
    incomeMax: 250000,
    residence: "rural",
    disability: false,
    bpl: false,
  },
};

describe("eligibility matching & search services", () => {
  afterAll(async () => {
    await pool.end();
  });

  it("builds accurate match reasons for matching citizen profile", () => {
    const result = buildMatchReasons(mockScheme, {
      age: 20,
      gender: "female",
      state: "Maharashtra",
      includeCentral: true,
      residence: "rural",
      caste: "SC",
      annualIncome: 180000,
      isStudent: true,
      onlyTailored: false,
      page: 1,
      limit: 12,
    });

    expect(result.isTailored).toBe(true);
    expect(result.reasons).toContain("Maharashtra State Scheme");
    expect(result.reasons).toContain("Age 16–25 yrs");
    expect(result.reasons).toContain("Targeted for female");
    expect(result.reasons).toContain("Category: SC");
    expect(result.reasons).toContain("Student / Education Benefit");
  });

  it("loads live PostgreSQL facets and supports hybrid search", async () => {
    const facets = await getFacets();
    expect(facets.totals.all).toBeGreaterThan(4000);
    expect(facets.categories.length).toBeGreaterThanOrEqual(15);

    const searchRes = await listSchemes({
      q: "kisan",
      category: [],
      includeCentral: false,
      sort: "relevance",
      page: 1,
      limit: 5,
    });
    expect(searchRes.total).toBeGreaterThan(0);
    expect(searchRes.items.length).toBeGreaterThan(0);

    const firstDetail = await getSchemeBySlug(searchRes.items[0].slug);
    expect(firstDetail).not.toBeNull();
    expect(firstDetail?.officialUrl).toContain("myscheme.gov.in");
  });

  it("evaluates deterministic PostgreSQL eligibility rules properly", async () => {
    const matched = await matchEligibility({
      age: 21,
      gender: "female",
      state: "Maharashtra",
      includeCentral: true,
      residence: "rural",
      caste: "SC",
      disability: false,
      bpl: false,
      isStudent: true,
      annualIncome: 150000,
      onlyTailored: false,
      page: 1,
      limit: 10,
    });

    expect(matched.total).toBeGreaterThan(0);
    for (const item of matched.items) {
      // Must never return a scheme strictly for another state
      if (item.level !== "Central") {
        expect(item.state).toBe("Maharashtra");
      }
      // Must never return a scheme strictly for male
      expect(["all", "female"]).toContain(item.eligibilitySummary.gender.toLowerCase());
      // Must respect income ceiling
      if (item.eligibilitySummary.incomeMax !== null) {
        expect(item.eligibilitySummary.incomeMax).toBeGreaterThanOrEqual(150000);
      }
    }
  });
});
