import type { BenefitCatalogue } from "../types/benefit.js";

/**
 * Integrity checks for a BenefitStack catalogue. Run at server start (fail
 * fast) and in tests. Enforces that curated data carries official evidence and
 * that synthetic fixtures never leak into the curated catalogue.
 */

const OFFICIAL_HOST = /(^|\.)(gov\.in|nic\.in)$/i;

export function isOfficialUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && OFFICIAL_HOST.test(u.hostname);
  } catch {
    return false;
  }
}

export function validateCatalogue(catalogue: BenefitCatalogue): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const curated = catalogue.dataset === "CURATED";

  for (const e of catalogue.entries) {
    if (ids.has(e.id)) problems.push(`Duplicate entry id ${e.id}`);
    ids.add(e.id);
    if (e.dataset !== catalogue.dataset) {
      problems.push(`${e.id}: dataset ${e.dataset} does not match catalogue dataset ${catalogue.dataset}`);
    }
    const amt = e.benefit.amount;
    if (amt && (amt.min < 0 || amt.max < amt.min || !Number.isFinite(amt.max))) {
      problems.push(`${e.id}: invalid amount range`);
    }
    if (!curated) continue;

    if (!isOfficialUrl(e.officialUrl)) problems.push(`${e.id}: officialUrl is not an official https URL`);
    if (e.applyUrl && !isOfficialUrl(e.applyUrl)) problems.push(`${e.id}: applyUrl is not an official https URL`);
    if (e.benefit.verification === "VERIFIED" && e.benefit.evidence.length === 0) {
      problems.push(`${e.id}: VERIFIED benefit has no evidence`);
    }
    if (e.benefit.verification === "VERIFIED" && amt === null && isCashKind(e.benefit.kind)) {
      problems.push(`${e.id}: VERIFIED cash benefit has no amount`);
    }
    for (const ev of e.benefit.evidence) {
      if (!isOfficialUrl(ev.sourceUrl)) problems.push(`${e.id}: benefit evidence URL not official (${ev.sourceUrl})`);
    }
    for (const c of e.eligibility) {
      if (c.provenance !== "CURATED_OFFICIAL") problems.push(`${e.id}/${c.id}: curated criterion must be CURATED_OFFICIAL`);
      if (!c.evidence || c.evidence.length === 0) problems.push(`${e.id}/${c.id}: criterion has no evidence`);
      for (const ev of c.evidence ?? []) {
        if (!isOfficialUrl(ev.sourceUrl)) problems.push(`${e.id}/${c.id}: evidence URL not official (${ev.sourceUrl})`);
      }
    }
    if (e.exclusionsExhaustive.value && e.exclusionsExhaustive.evidence.length === 0) {
      problems.push(`${e.id}: exclusionsExhaustive claimed without evidence`);
    }
    for (const t of e.excludesRecipientsOfTags) {
      if (t.evidence.length === 0) problems.push(`${e.id}: tag exclusion ${t.tag} has no evidence`);
    }
  }

  for (const r of catalogue.rules) {
    const refs = r.type === "PAIR" ? [r.a, r.b] : r.type === "AT_MOST" ? r.members.ids ?? [] : r.members;
    for (const id of refs) if (!ids.has(id)) problems.push(`Rule references unknown entry ${id}`);
    if (r.type === "AT_MOST" && !r.members.ids && !r.members.tag) problems.push(`Rule ${r.id} has no members`);
    if (curated && r.evidence.length === 0) problems.push(`Curated rule ${r.type === "PAIR" ? `${r.a}/${r.b}` : r.id} has no evidence`);
    for (const ev of r.evidence) {
      if (curated && !isOfficialUrl(ev.sourceUrl)) problems.push(`Rule evidence URL not official (${ev.sourceUrl})`);
    }
  }
  return problems;
}

function isCashKind(kind: string): boolean {
  return kind === "CASH_DBT" || kind === "SCHOLARSHIP" || kind === "PENSION" || kind === "HOUSING_GRANT";
}
