/**
 * BenefitStack optimiser — exact constrained subset selection.
 *
 * Pure (no I/O). Given candidate benefits with comparable values (already
 * normalised to one time horizon), pairwise compatibility statuses,
 * higher-order group limits and combined caps, find the subset with the
 * maximum total value such that:
 *
 *   1. No two selected items are VERIFIED_INCOMPATIBLE.
 *   2. No two selected items have UNKNOWN compatibility (unless the caller
 *      explicitly sets `allowUnknownPairs`, used only for "what if verified"
 *      scenarios — never for the confirmed total).
 *   3. Each group limit holds: |selected ∩ group| ≤ maxSelected. This models
 *      rules over 3+ schemes that cannot be expressed pairwise.
 *   4. Combined caps: the members of a cap contribute at most `cap` in total.
 *
 * Compatibility is NOT assumed transitive: only explicitly listed pairs carry
 * a status; every unlisted pair is UNKNOWN.
 *
 * Objective: maximise  Σ_{i ∈ S, i ∉ any cap} v_i  +  Σ_caps min(cap, Σ_{i ∈ S ∩ cap} v_i)
 *
 * Algorithm: depth-first branch-and-bound (include-first, items ordered by
 * value desc) with a greedy warm start and an admissible upper bound that
 * respects conflicts with the current partial selection, full groups and
 * remaining cap room. When the search completes, the result is PROVEN_OPTIMAL.
 * If the node budget is exhausted first, the best feasible selection found so
 * far is returned and labelled BEST_FOUND_WITHIN_BUDGET together with the
 * proven upper bound — it is never presented as optimal.
 */

export type CompatibilityStatus = "VERIFIED_COMPATIBLE" | "VERIFIED_INCOMPATIBLE" | "UNKNOWN";

export interface OptimizerItem {
  id: string;
  /** Comparable value (INR over the chosen horizon). Finite and ≥ 0. */
  value: number;
}

export interface PairRelation {
  a: string;
  b: string;
  status: CompatibilityStatus;
  reason: string;
}

export interface GroupLimit {
  id: string;
  members: string[];
  maxSelected: number;
  reason: string;
}

export interface CombinedCap {
  id: string;
  members: string[];
  /** Maximum combined value the members may contribute (same units as `value`). */
  cap: number;
  reason: string;
}

export interface OptimizationProblem {
  items: OptimizerItem[];
  /** Explicit pairwise statuses. Any pair not listed is UNKNOWN. */
  pairs: PairRelation[];
  groupLimits?: GroupLimit[];
  combinedCaps?: CombinedCap[];
  /** Default false: UNKNOWN pairs are treated as not combinable. */
  allowUnknownPairs?: boolean;
  /** Maximum search nodes before returning the best found (default 250,000). */
  nodeBudget?: number;
}

export type Optimality = "PROVEN_OPTIMAL" | "BEST_FOUND_WITHIN_BUDGET";

export interface CapReduction {
  capId: string;
  reduction: number;
}

export interface OptimizationResult {
  selected: string[];
  total: number;
  /** Sum of selected values before combined caps are applied. */
  rawSum: number;
  capReductions: CapReduction[];
  optimality: Optimality;
  /** Proven upper bound on the optimum (equals `total` when PROVEN_OPTIMAL). */
  upperBound: number;
  nodesExplored: number;
  algorithm: string;
}

export type ExclusionReasonType =
  | "INCOMPATIBLE_WITH_SELECTED"
  | "UNKNOWN_COMPATIBILITY_WITH_SELECTED"
  | "GROUP_LIMIT_REACHED"
  | "COMBINED_CAP_REACHED"
  | "NO_ADDITIONAL_VALUE";

export interface ExclusionReason {
  type: ExclusionReasonType;
  /** Selected items involved in the reason. */
  relatedIds: string[];
  message: string;
}

export type SelectionViolationType = "INCOMPATIBLE_PAIR" | "UNKNOWN_PAIR" | "GROUP_LIMIT_EXCEEDED";

export interface SelectionViolation {
  type: SelectionViolationType;
  ids: string[];
  message: string;
}

export interface SelectionEvaluation {
  selected: string[];
  /**
   * FEASIBLE_CONFIRMED: every pair verified compatible and all limits hold.
   * FEASIBLE_UNVERIFIED: no verified conflict, but some pairs are UNKNOWN.
   * INFEASIBLE: a verified incompatibility or group limit is violated.
   */
  status: "FEASIBLE_CONFIRMED" | "FEASIBLE_UNVERIFIED" | "INFEASIBLE";
  violations: SelectionViolation[];
  /** Capped total of the selection (only meaningful when not INFEASIBLE). */
  total: number;
  rawSum: number;
  capReductions: CapReduction[];
}

const DEFAULT_NODE_BUDGET = 250_000;

export class OptimizationInputError extends Error {}

/** Canonical key for an unordered pair. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`;
}

interface Compiled {
  ids: string[];
  values: number[];
  index: Map<string, number>;
  statusMatrix: CompatibilityStatus[][];
  reasonMatrix: string[][];
  conflict: boolean[][];
  groupsOf: number[][];
  groupMax: number[];
  capOf: number[]; // -1 when the item is in no cap
  capValue: number[];
}

function compile(problem: OptimizationProblem): Compiled {
  const n = problem.items.length;
  const ids = problem.items.map((i) => i.id);
  const index = new Map<string, number>();
  ids.forEach((id, k) => {
    if (index.has(id)) throw new OptimizationInputError(`Duplicate item id "${id}"`);
    index.set(id, k);
  });
  const values = problem.items.map((i) => {
    if (!Number.isFinite(i.value) || i.value < 0) {
      throw new OptimizationInputError(`Item "${i.id}" has an invalid value (${i.value})`);
    }
    return i.value;
  });

  const lookup = (id: string, ctx: string): number => {
    const k = index.get(id);
    if (k === undefined) throw new OptimizationInputError(`${ctx} references unknown item "${id}"`);
    return k;
  };

  const statusMatrix: CompatibilityStatus[][] = Array.from({ length: n }, () =>
    Array<CompatibilityStatus>(n).fill("UNKNOWN")
  );
  const reasonMatrix: string[][] = Array.from({ length: n }, () =>
    Array<string>(n).fill("Compatibility has not been verified from an official source.")
  );
  const seen = new Map<string, CompatibilityStatus>();
  for (const p of problem.pairs) {
    const a = lookup(p.a, "Pair relation");
    const b = lookup(p.b, "Pair relation");
    if (a === b) throw new OptimizationInputError(`Pair relation links "${p.a}" with itself`);
    const key = pairKey(p.a, p.b);
    const prev = seen.get(key);
    if (prev !== undefined && prev !== p.status) {
      throw new OptimizationInputError(`Contradictory statuses for pair ${p.a} / ${p.b}`);
    }
    seen.set(key, p.status);
    statusMatrix[a][b] = statusMatrix[b][a] = p.status;
    reasonMatrix[a][b] = reasonMatrix[b][a] = p.reason;
  }

  const allowUnknown = problem.allowUnknownPairs === true;
  const conflict: boolean[][] = statusMatrix.map((row, i) =>
    row.map(
      (s, j) => i !== j && (s === "VERIFIED_INCOMPATIBLE" || (s === "UNKNOWN" && !allowUnknown))
    )
  );

  const groupsOf: number[][] = Array.from({ length: n }, () => []);
  const groupMax: number[] = [];
  (problem.groupLimits ?? []).forEach((g, gi) => {
    if (!Number.isInteger(g.maxSelected) || g.maxSelected < 0) {
      throw new OptimizationInputError(`Group "${g.id}" has invalid maxSelected`);
    }
    groupMax.push(g.maxSelected);
    for (const id of new Set(g.members)) groupsOf[lookup(id, `Group "${g.id}"`)].push(gi);
  });

  const capOf = Array<number>(n).fill(-1);
  const capValue: number[] = [];
  (problem.combinedCaps ?? []).forEach((c, ci) => {
    if (!Number.isFinite(c.cap) || c.cap < 0) {
      throw new OptimizationInputError(`Cap "${c.id}" has an invalid cap`);
    }
    capValue.push(c.cap);
    for (const id of new Set(c.members)) {
      const k = lookup(id, `Cap "${c.id}"`);
      if (capOf[k] !== -1) {
        throw new OptimizationInputError(
          `Item "${id}" belongs to more than one combined cap; caps must be disjoint`
        );
      }
      capOf[k] = ci;
    }
  });

  return { ids, values, index, statusMatrix, reasonMatrix, conflict, groupsOf, groupMax, capOf, capValue };
}

function cappedTotal(c: Compiled, chosen: number[]): { total: number; rawSum: number; capSums: number[] } {
  const capSums = Array<number>(c.capValue.length).fill(0);
  let free = 0;
  let rawSum = 0;
  for (const k of chosen) {
    rawSum += c.values[k];
    if (c.capOf[k] === -1) free += c.values[k];
    else capSums[c.capOf[k]] += c.values[k];
  }
  let total = free;
  capSums.forEach((s, ci) => {
    total += Math.min(s, c.capValue[ci]);
  });
  return { total, rawSum, capSums };
}

function capReductionsFor(problem: OptimizationProblem, c: Compiled, capSums: number[]): CapReduction[] {
  const caps = problem.combinedCaps ?? [];
  return capSums
    .map((s, ci) => ({ capId: caps[ci].id, reduction: Math.max(0, s - c.capValue[ci]) }))
    .filter((r) => r.reduction > 0);
}

export function optimizeBenefits(problem: OptimizationProblem): OptimizationResult {
  const c = compile(problem);
  const n = c.ids.length;
  const budget = problem.nodeBudget ?? DEFAULT_NODE_BUDGET;

  // Search order: value desc, id asc (deterministic).
  const order = Array.from({ length: n }, (_, k) => k).sort(
    (x, y) => c.values[y] - c.values[x] || (c.ids[x] < c.ids[y] ? -1 : c.ids[x] > c.ids[y] ? 1 : 0)
  );

  const groupCount = Array<number>(c.groupMax.length).fill(0);
  const capSum = Array<number>(c.capValue.length).fill(0);
  const blockedBy = Array<number>(n).fill(0); // number of selected items conflicting with k
  const chosen: number[] = [];

  const canAdd = (k: number): boolean => {
    if (blockedBy[k] > 0) return false;
    for (const g of c.groupsOf[k]) if (groupCount[g] >= c.groupMax[g]) return false;
    return true;
  };
  const marginal = (k: number): number => {
    const ci = c.capOf[k];
    if (ci === -1) return c.values[k];
    return Math.max(0, Math.min(c.values[k], c.capValue[ci] - capSum[ci]));
  };
  const add = (k: number) => {
    chosen.push(k);
    for (const g of c.groupsOf[k]) groupCount[g] += 1;
    if (c.capOf[k] !== -1) capSum[c.capOf[k]] += c.values[k];
    for (let j = 0; j < n; j++) if (c.conflict[k][j]) blockedBy[j] += 1;
  };
  const remove = (k: number) => {
    chosen.pop();
    for (const g of c.groupsOf[k]) groupCount[g] -= 1;
    if (c.capOf[k] !== -1) capSum[c.capOf[k]] -= c.values[k];
    for (let j = 0; j < n; j++) if (c.conflict[k][j]) blockedBy[j] -= 1;
  };

  /** Admissible upper bound on value obtainable from order[pos..]. */
  const optimisticRemaining = (pos: number): number => {
    let free = 0;
    const capExtra = Array<number>(c.capValue.length).fill(0);
    for (let p = pos; p < n; p++) {
      const k = order[p];
      if (!canAdd(k)) continue;
      if (c.capOf[k] === -1) free += c.values[k];
      else capExtra[c.capOf[k]] += c.values[k];
    }
    let bound = free;
    capExtra.forEach((extra, ci) => {
      bound += Math.min(extra, Math.max(0, c.capValue[ci] - capSum[ci]));
    });
    return bound;
  };

  // Greedy warm start (feasible by construction).
  let bestTotal = 0;
  let bestSet: number[] = [];
  {
    let total = 0;
    for (const k of order) {
      if (canAdd(k) && marginal(k) > 0) {
        total += marginal(k);
        add(k);
      }
    }
    bestTotal = total;
    bestSet = [...chosen];
    for (let i = chosen.length - 1; i >= 0; i--) remove(chosen[i]);
  }

  const rootBound = optimisticRemaining(0);
  let nodes = 0;
  let exhausted = false;

  const dfs = (pos: number, current: number): void => {
    if (exhausted) return;
    nodes += 1;
    if (nodes > budget) {
      exhausted = true;
      return;
    }
    if (current > bestTotal) {
      bestTotal = current;
      bestSet = [...chosen];
    }
    if (pos >= n) return;
    if (current + optimisticRemaining(pos) <= bestTotal) return;

    const k = order[pos];
    if (canAdd(k)) {
      const gain = marginal(k);
      if (gain > 0) {
        add(k);
        dfs(pos + 1, current + gain);
        remove(k);
      }
    }
    dfs(pos + 1, current);
  };
  dfs(0, 0);

  const selectedIdx = [...bestSet].sort((x, y) => order.indexOf(x) - order.indexOf(y));
  const { total, rawSum, capSums } = cappedTotal(c, selectedIdx);
  const proven = !exhausted;

  return {
    selected: selectedIdx.map((k) => c.ids[k]),
    total,
    rawSum,
    capReductions: capReductionsFor(problem, c, capSums),
    optimality: proven ? "PROVEN_OPTIMAL" : "BEST_FOUND_WITHIN_BUDGET",
    upperBound: proven ? total : Math.max(total, rootBound),
    nodesExplored: Math.min(nodes, budget),
    algorithm: "branch-and-bound (include-first DFS, greedy warm start, conflict/group/cap-aware bound)",
  };
}

/** Explain why each non-selected item is not part of `selected`. */
export function explainExclusions(
  problem: OptimizationProblem,
  selected: readonly string[]
): Map<string, ExclusionReason[]> {
  const c = compile(problem);
  const sel = selected.map((id) => {
    const k = c.index.get(id);
    if (k === undefined) throw new OptimizationInputError(`Selected id "${id}" is not an item`);
    return k;
  });
  const selSet = new Set(sel);
  const { capSums } = cappedTotal(c, sel);
  const groups = problem.groupLimits ?? [];
  const caps = problem.combinedCaps ?? [];
  const out = new Map<string, ExclusionReason[]>();

  for (let k = 0; k < c.ids.length; k++) {
    if (selSet.has(k)) continue;
    const reasons: ExclusionReason[] = [];

    for (const j of sel) {
      const status = c.statusMatrix[k][j];
      if (status === "VERIFIED_INCOMPATIBLE") {
        reasons.push({
          type: "INCOMPATIBLE_WITH_SELECTED",
          relatedIds: [c.ids[j]],
          message: c.reasonMatrix[k][j],
        });
      } else if (status === "UNKNOWN" && problem.allowUnknownPairs !== true) {
        reasons.push({
          type: "UNKNOWN_COMPATIBILITY_WITH_SELECTED",
          relatedIds: [c.ids[j]],
          message: c.reasonMatrix[k][j],
        });
      }
    }
    for (const g of c.groupsOf[k]) {
      const members = sel.filter((j) => c.groupsOf[j].includes(g));
      if (members.length >= c.groupMax[g]) {
        reasons.push({
          type: "GROUP_LIMIT_REACHED",
          relatedIds: members.map((j) => c.ids[j]),
          message: groups[g].reason,
        });
      }
    }
    const ci = c.capOf[k];
    if (ci !== -1 && capSums[ci] >= c.capValue[ci]) {
      reasons.push({
        type: "COMBINED_CAP_REACHED",
        relatedIds: sel.filter((j) => c.capOf[j] === ci).map((j) => c.ids[j]),
        message: caps[ci].reason,
      });
    }
    if (reasons.length === 0) {
      reasons.push({
        type: "NO_ADDITIONAL_VALUE",
        relatedIds: [],
        message: "Adding this benefit would not increase the compatible total.",
      });
    }
    out.set(c.ids[k], reasons);
  }
  return out;
}

/** Evaluate a citizen's manually chosen combination against the same rules. */
export function evaluateSelection(
  problem: OptimizationProblem,
  selectedIds: readonly string[]
): SelectionEvaluation {
  const c = compile(problem);
  const unique = Array.from(new Set(selectedIds));
  const sel = unique.map((id) => {
    const k = c.index.get(id);
    if (k === undefined) throw new OptimizationInputError(`Selected id "${id}" is not an item`);
    return k;
  });

  const violations: SelectionViolation[] = [];
  for (let x = 0; x < sel.length; x++) {
    for (let y = x + 1; y < sel.length; y++) {
      const a = sel[x];
      const b = sel[y];
      const status = c.statusMatrix[a][b];
      if (status === "VERIFIED_INCOMPATIBLE") {
        violations.push({ type: "INCOMPATIBLE_PAIR", ids: [c.ids[a], c.ids[b]], message: c.reasonMatrix[a][b] });
      } else if (status === "UNKNOWN") {
        violations.push({ type: "UNKNOWN_PAIR", ids: [c.ids[a], c.ids[b]], message: c.reasonMatrix[a][b] });
      }
    }
  }
  (problem.groupLimits ?? []).forEach((g, gi) => {
    const members = sel.filter((k) => c.groupsOf[k].includes(gi));
    if (members.length > g.maxSelected) {
      violations.push({
        type: "GROUP_LIMIT_EXCEEDED",
        ids: members.map((k) => c.ids[k]),
        message: g.reason,
      });
    }
  });

  const { total, rawSum, capSums } = cappedTotal(c, sel);
  const hard = violations.some((v) => v.type !== "UNKNOWN_PAIR");
  const unknown = violations.some((v) => v.type === "UNKNOWN_PAIR");

  return {
    selected: unique,
    status: hard ? "INFEASIBLE" : unknown ? "FEASIBLE_UNVERIFIED" : "FEASIBLE_CONFIRMED",
    violations,
    total,
    rawSum,
    capReductions: capReductionsFor(problem, c, capSums),
  };
}
