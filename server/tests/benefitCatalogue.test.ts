import { describe, expect, it } from "vitest";
import { CURATED_BENEFIT_CATALOGUE } from "../src/data/benefitCatalogue.js";
import { SYNTHETIC_BENEFIT_CATALOGUE } from "../src/data/syntheticBenefitFixtures.js";
import { computeBenefitStack } from "../src/services/benefitStackService.js";
import { isOfficialUrl, validateCatalogue } from "../src/services/catalogueIntegrity.js";
import { evaluateEligibility } from "../src/services/eligibilityEngine.js";
import { CitizenProfileSchema, CitizenProfile } from "../src/types/profile.js";

const stack = (profile: CitizenProfile, horizonMonths = 12, selectedIds?: string[]) =>
  computeBenefitStack(CURATED_BENEFIT_CATALOGUE, { profile, horizonMonths, selectedIds });

const entry = (id: string) => {
  const e = CURATED_BENEFIT_CATALOGUE.entries.find((x) => x.id === id);
  if (!e) throw new Error(`no entry ${id}`);
  return e;
};

const ALL_CLEAR_FARMER: CitizenProfile = {
  landholdingFarmerFamily: true,
  familyIncomeTaxPayer: false,
  familyConstitutionalPostHolder: false,
  familyGovernmentEmployee: false,
  familyPensionerAbove10k: false,
  familyRegisteredProfessional: false,
};

describe("curated catalogue integrity", () => {
  it("passes integrity validation (evidence, official URLs, no dataset mixing)", () => {
    expect(validateCatalogue(CURATED_BENEFIT_CATALOGUE)).toEqual([]);
    expect(validateCatalogue(SYNTHETIC_BENEFIT_CATALOGUE)).toEqual([]);
  });

  it("never mixes synthetic fixtures into the curated catalogue", () => {
    expect(CURATED_BENEFIT_CATALOGUE.entries.every((e) => e.dataset === "CURATED")).toBe(true);
    expect(CURATED_BENEFIT_CATALOGUE.entries.some((e) => /synthetic/i.test(e.id + e.name))).toBe(false);
    const ids = new Set(CURATED_BENEFIT_CATALOGUE.entries.map((e) => e.id));
    expect(SYNTHETIC_BENEFIT_CATALOGUE.entries.some((e) => ids.has(e.id))).toBe(false);
  });

  it("only cites official government hosts and rejects look-alike hosts", () => {
    expect(isOfficialUrl("https://pmkisan.gov.in/")).toBe(true);
    expect(isOfficialUrl("http://pmkisan.gov.in/")).toBe(false);
    expect(isOfficialUrl("https://pmkisan.gov.in.evil.com/")).toBe(false);
    expect(isOfficialUrl("https://notgov.in/")).toBe(false);
    for (const e of CURATED_BENEFIT_CATALOGUE.entries) {
      expect(isOfficialUrl(e.officialUrl), e.id).toBe(true);
      for (const ev of e.benefit.evidence) expect(isOfficialUrl(ev.sourceUrl), `${e.id} ${ev.sourceUrl}`).toBe(true);
    }
  });

  it("keeps verified compatibility to rules an official source states", () => {
    for (const r of CURATED_BENEFIT_CATALOGUE.rules) {
      expect(r.evidence.length, "every compatibility rule needs evidence").toBeGreaterThan(0);
    }
    // Only the PMMVY–JSY pairing is stated officially among the curated schemes.
    expect(CURATED_BENEFIT_CATALOGUE.rules.filter((r) => r.type === "PAIR")).toHaveLength(1);
  });

  it("every entry that can feed the optimiser carries a verified, evidenced amount", () => {
    for (const e of CURATED_BENEFIT_CATALOGUE.entries) {
      if (e.benefit.certainty === "ENTITLEMENT" && e.benefit.verification === "VERIFIED" && e.benefit.amount) {
        expect(e.benefit.evidence.length, e.id).toBeGreaterThan(0);
        expect(e.benefit.amount.min, e.id).toBeGreaterThan(0);
      }
    }
  });
});

describe("curated catalogue — citizen scenarios", () => {
  it("shows an honest empty state with unanswered facts, never a guess", () => {
    const r = stack({});
    expect(r.recommended.total).toBe(0);
    expect(r.recommended.schemeIds).toEqual([]);
    expect(r.candidates).toEqual([]);
    expect(r.needsInformation.length).toBeGreaterThan(0);
  });

  it("confirms PM-KISAN for a landholding family with no exclusions", () => {
    const r = stack(ALL_CLEAR_FARMER);
    expect(r.recommended.schemeIds).toEqual(["pm-kisan"]);
    expect(r.recommended.total).toBe(6000);
    expect(r.recommended.optimality).toBe("PROVEN_OPTIMAL");
  });

  it("normalises recurring PM-KISAN income to the chosen horizon", () => {
    expect(stack(ALL_CLEAR_FARMER, 36).recommended.total).toBe(18_000);
    expect(stack(ALL_CLEAR_FARMER, 60).recommended.total).toBe(30_000);
  });

  it("rules out PM-KISAN when any listed exclusion applies, and says why", () => {
    const r = stack({ ...ALL_CLEAR_FARMER, familyIncomeTaxPayer: true });
    const row = r.notEligible.find((n) => n.scheme.id === "pm-kisan");
    expect(row?.resolvable).toBe(false);
    expect(row?.failures[0].label).toMatch(/income tax/i);
    expect(row?.failures[0].evidence[0].sourceUrl).toMatch(/pmkisan\.gov\.in/);
    expect(r.recommended.total).toBe(0);
  });

  it("does not combine PM-KISAN and PMMVY: compatibility is unknown and reported separately", () => {
    const profile: CitizenProfile = {
      ...ALL_CLEAR_FARMER,
      gender: "female",
      age: 28,
      pregnantOrLactating: true,
      childBirthOrder: 1,
      caste: "SC",
      governmentEmployee: false,
    };
    const r = stack(profile);
    expect(r.candidates.map((c) => c.id).sort()).toEqual(["pm-kisan", "pmmvy"]);
    // Confirmed total takes the single better scheme.
    expect(r.recommended.schemeIds).toEqual(["pm-kisan"]);
    expect(r.recommended.total).toBe(6000);
    // The larger combination is shown only as unconfirmed upside.
    expect(r.potentialIfVerified?.total).toBe(11_000);
    expect(r.potentialIfVerified?.additional).toBe(5000);
    expect(r.potentialIfVerified?.unverifiedPairs.map((p) => p.basis)).toEqual(["NO_OFFICIAL_EVIDENCE"]);
    expect(r.excluded[0].reasons[0].type).toBe("UNKNOWN_COMPATIBILITY_WITH_SELECTED");
  });

  it("flags a manual PM-KISAN + PMMVY selection as unverified rather than valid", () => {
    const profile: CitizenProfile = {
      ...ALL_CLEAR_FARMER,
      gender: "female",
      age: 28,
      pregnantOrLactating: true,
      childBirthOrder: 1,
      caste: "SC",
      governmentEmployee: false,
    };
    const r = stack(profile, 12, ["pm-kisan", "pmmvy"]);
    expect(r.manualSelection?.status).toBe("FEASIBLE_UNVERIFIED");
    expect(r.manualSelection?.total).toBe(11_000);
    expect(r.manualSelection?.differenceFromRecommended).toBe(5000);
  });

  it("applies PMMVY's second-child rule: only a girl qualifies", () => {
    const base: CitizenProfile = {
      gender: "female",
      age: 30,
      pregnantOrLactating: true,
      caste: "SC",
      governmentEmployee: false,
    };
    const girl = evaluateEligibility({ ...base, childBirthOrder: 2, secondChildIsGirl: true }, entry("pmmvy").eligibility);
    const boy = evaluateEligibility({ ...base, childBirthOrder: 2, secondChildIsGirl: false }, entry("pmmvy").eligibility);
    const third = evaluateEligibility({ ...base, childBirthOrder: 3 }, entry("pmmvy").eligibility);
    expect(girl.status).toBe("ELIGIBLE");
    expect(boy.status).toBe("INELIGIBLE");
    expect(third.status).toBe("INELIGIBLE");
  });

  it("treats PMMVY's qualifying-group list as any-one-of, with an unmodelled route kept open", () => {
    const base: CitizenProfile = {
      gender: "female",
      age: 30,
      pregnantOrLactating: true,
      childBirthOrder: 1,
      governmentEmployee: false,
    };
    // Income below ₹8 lakh qualifies even without caste/BPL.
    expect(evaluateEligibility({ ...base, annualIncome: 300_000, caste: "General", bpl: false }, entry("pmmvy").eligibility).status).toBe("ELIGIBLE");
    // Every modelled route fails, but a route we cannot model (e.g. e-Shram) may still apply → not a hard refusal.
    const high = evaluateEligibility({ ...base, annualIncome: 2_000_000, caste: "General", bpl: false, disabilityPercent: 0 }, entry("pmmvy").eligibility);
    expect(high.status).toBe("LIKELY_ELIGIBLE");
    expect(high.manualChecks.some((m) => m.blocking && /e-Shram/.test(m.note))).toBe(true);
  });

  it("keeps non-blocking declarations visible without downgrading the status", () => {
    const ev = evaluateEligibility(
      { gender: "female", age: 30, pregnantOrLactating: true, childBirthOrder: 1, caste: "SC", governmentEmployee: false },
      entry("pmmvy").eligibility
    );
    expect(ev.status).toBe("ELIGIBLE");
    expect(ev.manualChecks).toEqual([expect.objectContaining({ criterionId: "no-similar-benefit", blocking: false })]);
  });

  it("recommends the SC Pre-Matric scholarship for an eligible Class IX student, and not NMMSS as a sure thing", () => {
    const r = stack({ caste: "SC", educationLevel: "class_9_10", annualIncome: 200_000 });
    expect(r.recommended.schemeIds).toEqual(["pre-matric-sc"]);
    expect(r.recommended.total).toBe(3500);
    // NMMSS is merit-selected and needs a manual school check → conditional, not in the total.
    expect(r.conditionalOpportunities.map((c) => c.scheme.id)).toContain("nmmss");
    expect(r.recommended.schemeIds).not.toContain("nmmss");
  });

  it("treats scholarships as mutually exclusive, with the official clause as the reason", () => {
    const r = stack({ caste: "SC", educationLevel: "class_9_10", annualIncome: 200_000 }, 12, ["pre-matric-sc", "nmmss"]);
    // NMMSS is not a confirmed candidate, so the manual selection ignores it with a reason.
    expect(r.manualSelection?.ignored.map((i) => i.id)).toEqual(["nmmss"]);
    const pairs = computeBenefitStack(CURATED_BENEFIT_CATALOGUE, {
      profile: { caste: "SC", educationLevel: "class_11_12", annualIncome: 200_000 },
      horizonMonths: 12,
    });
    // Post-matric and the other scholarships can never be summed.
    expect(pairs.candidates.map((c) => c.id)).toEqual(["pms-sc"]);
  });

  it("applies the NSAP age and widow carve-outs instead of double counting pensions", () => {
    const widow65: CitizenProfile = { age: 65, gender: "female", bpl: true, widow: true, disability: false };
    const r = stack(widow65);
    const oaps = r.notEligible.find((n) => n.scheme.id === "nsap-ignoaps");
    expect(oaps?.failures[0].label).toMatch(/widow/i);
    expect(r.conditionalOpportunities.map((c) => c.scheme.id)).toContain("nsap-ignwps");
    // Widow pension is selection-based (State ceilings), so it is never added to the confirmed total.
    expect(r.recommended.total).toBe(0);
  });

  it("asks for disability percentage when a disabled senior's pension scheme is undecided", () => {
    const r = stack({ age: 65, bpl: true, widow: false, disability: true });
    const row = r.needsInformation.find((n) => n.scheme.id === "nsap-ignoaps");
    expect(row?.missingFacts.map((m) => m.fact)).toEqual(["disabilityPercent"]);
  });

  it("lists PM-JAY as non-cash cover and never adds ₹5 lakh to a cash total", () => {
    const senior = stack({ age: 72 });
    const row = senior.nonCash.find((n) => n.scheme.id === "ab-pmjay");
    expect(row?.scheme.eligibility.status).toBe("ELIGIBLE");
    expect(row?.scheme.nonCashDescription).toMatch(/5,00,000/);
    expect(senior.recommended.total).toBe(0);
    const younger = stack({ age: 40 });
    const pending = younger.nonCash.find((n) => n.scheme.id === "ab-pmjay");
    expect(pending?.scheme.eligibility.status).toBe("LIKELY_ELIGIBLE");
    expect(pending?.scheme.eligibility.manualChecks.some((m) => m.blocking)).toBe(true);
  });

  it("keeps a contributory pension out of current assistance", () => {
    const r = stack({ age: 30, monthlyIncome: 9000, incomeTaxPayer: false, socialSecurityMember: false });
    expect(r.nonCash.map((n) => n.scheme.id)).toContain("pm-sym");
    expect(r.recommended.total).toBe(0);
  });

  it("separates self and family government employment (PMMVY vs PM-KISAN)", () => {
    const selfOnly = evaluateEligibility({ governmentEmployee: false, familyGovernmentEmployee: true }, [
      ...entry("pmmvy").eligibility.filter((c) => c.id === "not-govt-employee"),
    ]);
    expect(selfOnly.status).toBe("ELIGIBLE");
    const family = evaluateEligibility({ familyGovernmentEmployee: true }, entry("pm-kisan").eligibility.filter((c) => c.id === "govt"));
    expect(family.status).toBe("INELIGIBLE");
  });

  it("validates the extended profile contract", () => {
    expect(CitizenProfileSchema.safeParse({ familyGovernmentEmployee: true, disabilityPercent: 80 }).success).toBe(true);
    expect(CitizenProfileSchema.safeParse({ disabilityPercent: 101 }).success).toBe(false);
  });
});
