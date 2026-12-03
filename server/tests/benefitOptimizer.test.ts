import { describe, expect, it } from "vitest";
import {
  CompatibilityStatus,
  evaluateSelection,
  explainExclusions,
  OptimizationInputError,
  OptimizationProblem,
  optimizeBenefits,
  PairRelation,
} from "../src/services/benefitOptimizer.js";
import { computeBenefitStack, normaliseAmount } from "../src/services/benefitStackService.js";
import { SYNTHETIC_BENEFIT_CATALOGUE } from "../src/data/syntheticBenefitFixtures.js";

const A = { id: "A", value: 25_000 };
const B = { id: "B", value: 18_000 };
const C = { id: "C", value: 8_000 };
const D = { id: "D", value: 6_000 };

const rel = (a: string, b: string, status: CompatibilityStatus): PairRelation => ({
  a,
  b,
  status,
  reason: `${a}-${b} ${status}`,
});

/** Mandated fixture: A and B mutually exclusive; all other pairs explicitly compatible. */
function mandatedProblem(): OptimizationProblem {
  return {
    items: [A, B, C, D],
    pairs: [
      rel("A", "B", "VERIFIED_INCOMPATIBLE"),
      rel("A", "C", "VERIFIED_COMPATIBLE"),
      rel("A", "D", "VERIFIED_COMPATIBLE"),
      rel("B", "C", "VERIFIED_COMPATIBLE"),
      rel("B", "D", "VERIFIED_COMPATIBLE"),
      rel("C", "D", "VERIFIED_COMPATIBLE"),
    ],
  };
}

describe("BenefitStack optimiser — mandated fixture", () => {
  it("selects A + C + D = ₹39,000 and proves optimality", () => {
    const r = optimizeBenefits(mandatedProblem());
    expect([...r.selected].sort()).toEqual(["A", "C", "D"]);
    expect(r.total).toBe(39_000);
    expect(r.optimality).toBe("PROVEN_OPTIMAL");
    expect(r.upperBound).toBe(39_000);
  });

  it("never adds every amount blindly (A + B + C + D = ₹57,000 is infeasible)", () => {
    const r = optimizeBenefits(mandatedProblem());
    expect(r.total).not.toBe(57_000);
    const all = evaluateSelection(mandatedProblem(), ["A", "B", "C", "D"]);
    expect(all.status).toBe("INFEASIBLE");
    expect(all.violations).toEqual([
      expect.objectContaining({ type: "INCOMPATIBLE_PAIR", ids: ["A", "B"] }),
    ]);
  });

  it("explains that B is excluded because it conflicts with selected A", () => {
    const p = mandatedProblem();
    const r = optimizeBenefits(p);
    const why = explainExclusions(p, r.selected);
    expect(why.get("B")).toEqual([
      expect.objectContaining({ type: "INCOMPATIBLE_WITH_SELECTED", relatedIds: ["A"] }),
    ]);
    expect(why.has("A")).toBe(false);
  });

  it("evaluates a manual B + C + D selection as feasible but ₹7,000 below the optimum", () => {
    const p = mandatedProblem();
    const manual = evaluateSelection(p, ["B", "C", "D"]);
    expect(manual.status).toBe("FEASIBLE_CONFIRMED");
    expect(manual.total).toBe(32_000);
    expect(manual.total - optimizeBenefits(p).total).toBe(-7_000);
  });

  it("produces the same result through the full BenefitStack service on the synthetic catalogue", () => {
    const res = computeBenefitStack(SYNTHETIC_BENEFIT_CATALOGUE, { profile: {}, horizonMonths: 12 });
    expect(res.dataset).toBe("SYNTHETIC");
    expect([...res.recommended.schemeIds].sort()).toEqual(["synthetic-a", "synthetic-c", "synthetic-d"]);
    expect(res.recommended.total).toBe(39_000);
    expect(res.recommended.optimality).toBe("PROVEN_OPTIMAL");
    expect(res.excluded).toEqual([
      {
        schemeId: "synthetic-b",
        reasons: [expect.objectContaining({ type: "INCOMPATIBLE_WITH_SELECTED", relatedIds: ["synthetic-a"] })],
      },
    ]);
    expect(res.potentialIfVerified).toBeNull();
    expect(res.coverage.notes.join(" ")).toMatch(/not real government schemes/i);
  });

  it("recalculates a manual selection through the service", () => {
    const res = computeBenefitStack(SYNTHETIC_BENEFIT_CATALOGUE, {
      profile: {},
      horizonMonths: 12,
      selectedIds: ["synthetic-a", "synthetic-b", "unknown-id"],
    });
    expect(res.manualSelection?.status).toBe("INFEASIBLE");
    expect(res.manualSelection?.ignored).toEqual([
      { id: "unknown-id", reason: "Unknown scheme id for this catalogue." },
    ]);
  });
});

describe("BenefitStack optimiser — compatibility semantics", () => {
  it("treats UNKNOWN compatibility as not combinable for the confirmed total", () => {
    const p = mandatedProblem();
    p.pairs = p.pairs.map((x) => (x.a === "A" && x.b === "C" ? rel("A", "C", "UNKNOWN") : x));
    const r = optimizeBenefits(p);
    // A+D = 31,000 is beaten by B+C+D = 32,000 — greedy-by-value would miss this.
    expect([...r.selected].sort()).toEqual(["B", "C", "D"]);
    expect(r.total).toBe(32_000);
  });

  it("treats unlisted pairs as UNKNOWN rather than compatible", () => {
    const r = optimizeBenefits({ items: [A, C], pairs: [] });
    expect(r.selected).toEqual(["A"]);
    const sel = evaluateSelection({ items: [A, C], pairs: [] }, ["A", "C"]);
    expect(sel.status).toBe("FEASIBLE_UNVERIFIED");
  });

  it("allows UNKNOWN pairs only when explicitly requested (what-if scenario)", () => {
    const r = optimizeBenefits({ items: [A, C], pairs: [], allowUnknownPairs: true });
    expect(r.total).toBe(33_000);
  });

  it("does not assume compatibility is transitive", () => {
    const r = optimizeBenefits({
      items: [A, C, D],
      pairs: [
        rel("A", "C", "VERIFIED_COMPATIBLE"),
        rel("C", "D", "VERIFIED_COMPATIBLE"),
        rel("A", "D", "VERIFIED_INCOMPATIBLE"),
      ],
    });
    expect([...r.selected].sort()).toEqual(["A", "C"]);
    expect(r.total).toBe(33_000);
  });

  it("enforces higher-order group limits that are not pairwise", () => {
    const p = mandatedProblem();
    p.groupLimits = [{ id: "g", members: ["A", "C", "D"], maxSelected: 2, reason: "At most two of A, C, D" }];
    const r = optimizeBenefits(p);
    expect([...r.selected].sort()).toEqual(["A", "C"]);
    expect(r.total).toBe(33_000);
    const why = explainExclusions(p, r.selected);
    expect(why.get("D")?.[0]?.type).toBe("GROUP_LIMIT_REACHED");
    expect(evaluateSelection(p, ["A", "C", "D"]).status).toBe("INFEASIBLE");
  });

  it("applies combined caps across schemes covering the same expense", () => {
    const p = mandatedProblem();
    p.combinedCaps = [{ id: "cap", members: ["C", "D"], cap: 10_000, reason: "C and D share a ₹10,000 limit" }];
    const r = optimizeBenefits(p);
    expect(r.total).toBe(35_000);
    expect(r.rawSum).toBe(39_000);
    expect(r.capReductions).toEqual([{ capId: "cap", reduction: 4_000 }]);
  });
});

describe("BenefitStack optimiser — input validation and bounded execution", () => {
  it("rejects invalid values, duplicate ids, unknown references and overlapping caps", () => {
    expect(() => optimizeBenefits({ items: [{ id: "x", value: -1 }], pairs: [] })).toThrow(OptimizationInputError);
    expect(() => optimizeBenefits({ items: [{ id: "x", value: Number.NaN }], pairs: [] })).toThrow(OptimizationInputError);
    expect(() => optimizeBenefits({ items: [A, A], pairs: [] })).toThrow(OptimizationInputError);
    expect(() => optimizeBenefits({ items: [A], pairs: [rel("A", "Z", "VERIFIED_COMPATIBLE")] })).toThrow(
      OptimizationInputError
    );
    expect(() =>
      optimizeBenefits({
        items: [A, B],
        pairs: [rel("A", "B", "VERIFIED_COMPATIBLE"), rel("B", "A", "VERIFIED_INCOMPATIBLE")],
      })
    ).toThrow(OptimizationInputError);
    expect(() =>
      optimizeBenefits({
        items: [A, B, C],
        pairs: [],
        combinedCaps: [
          { id: "c1", members: ["A", "B"], cap: 1, reason: "" },
          { id: "c2", members: ["B", "C"], cap: 1, reason: "" },
        ],
      })
    ).toThrow(OptimizationInputError);
  });

  it("labels a budget-limited search as BEST_FOUND_WITHIN_BUDGET, never PROVEN_OPTIMAL", () => {
    const n = 30;
    const items = Array.from({ length: n }, (_, i) => ({ id: `s${i}`, value: 1000 + ((i * 7919) % 997) }));
    const pairs: PairRelation[] = [];
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++)
        pairs.push(rel(`s${i}`, `s${j}`, (i * 31 + j * 17) % 5 === 0 ? "VERIFIED_INCOMPATIBLE" : "VERIFIED_COMPATIBLE"));
    const limited = optimizeBenefits({ items, pairs, nodeBudget: 5 });
    expect(limited.optimality).toBe("BEST_FOUND_WITHIN_BUDGET");
    expect(limited.upperBound).toBeGreaterThanOrEqual(limited.total);
    const feasibility = evaluateSelection({ items, pairs }, limited.selected);
    expect(feasibility.status).toBe("FEASIBLE_CONFIRMED");

    const full = optimizeBenefits({ items, pairs });
    expect(full.optimality).toBe("PROVEN_OPTIMAL");
    expect(full.total).toBeGreaterThanOrEqual(limited.total);
  });
});

describe("BenefitStack optimiser — exactness against brute force", () => {
  // Deterministic PRNG (mulberry32) so failures are reproducible.
  function rng(seed: number) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function bruteForce(p: OptimizationProblem): number {
    const n = p.items.length;
    let best = 0;
    for (let mask = 0; mask < 1 << n; mask++) {
      const ids = p.items.filter((_, i) => mask & (1 << i)).map((x) => x.id);
      const ev = evaluateSelection(p, ids);
      if (ev.status === "FEASIBLE_CONFIRMED") best = Math.max(best, ev.total);
    }
    return best;
  }

  it("matches exhaustive enumeration on 300 random constrained instances", () => {
    const rand = rng(20261203);
    for (let t = 0; t < 300; t++) {
      const n = 3 + Math.floor(rand() * 8); // 3..10 items
      const items = Array.from({ length: n }, (_, i) => ({ id: `x${i}`, value: Math.floor(rand() * 20) * 1000 }));
      const pairs: PairRelation[] = [];
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const r = rand();
          const status: CompatibilityStatus =
            r < 0.2 ? "VERIFIED_INCOMPATIBLE" : r < 0.3 ? "UNKNOWN" : "VERIFIED_COMPATIBLE";
          pairs.push(rel(`x${i}`, `x${j}`, status));
        }
      const shuffled = [...items].sort(() => rand() - 0.5);
      const groupMembers = shuffled.slice(0, Math.min(n, 3)).map((x) => x.id);
      const capMembers = shuffled.slice(3, 5).map((x) => x.id);
      const p: OptimizationProblem = {
        items,
        pairs,
        groupLimits: rand() < 0.5 ? [{ id: "g", members: groupMembers, maxSelected: 1 + Math.floor(rand() * 2), reason: "" }] : [],
        combinedCaps:
          capMembers.length === 2 && rand() < 0.5
            ? [{ id: "c", members: capMembers, cap: Math.floor(rand() * 15) * 1000, reason: "" }]
            : [],
      };
      const r = optimizeBenefits(p);
      expect(r.optimality).toBe("PROVEN_OPTIMAL");
      expect(evaluateSelection(p, r.selected).status).toBe("FEASIBLE_CONFIRMED");
      expect(r.total).toBe(bruteForce(p));
    }
  });
});

describe("benefit normalisation", () => {
  it("scales recurring benefits to the horizon and counts one-time benefits once", () => {
    expect(normaliseAmount(500, "MONTHLY", 12)).toBe(6_000);
    expect(normaliseAmount(6_000, "ANNUAL", 12)).toBe(6_000);
    expect(normaliseAmount(6_000, "ANNUAL", 36)).toBe(18_000);
    expect(normaliseAmount(5_000, "ONE_TIME", 60)).toBe(5_000);
  });

  it("rejects unsupported horizons", () => {
    expect(() => computeBenefitStack(SYNTHETIC_BENEFIT_CATALOGUE, { profile: {}, horizonMonths: 7 })).toThrow();
  });
});
