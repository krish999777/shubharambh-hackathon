import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  CircleHelp,
  ExternalLink,
  FlaskConical,
  Info,
  Layers,
  Loader2,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { evaluateBenefitStack, runBenefitStackDemo } from "../api/client";
import { FACT_SPECS, FactInput, getFactLabel } from "../components/benefitStack/FactInput";
import { useLanguage } from "../context/LanguageContext";
import { useCitizenProfile } from "../state/CitizenProfileContext";
import type {
  BenefitStackResult,
  CitizenProfileKey,
  Evidence,
  SchemeBenefitView,
} from "../types/benefitStack";

type Mode = "real" | "demo";
type Horizon = 12 | 36 | 60;

const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

const BASIC_FACTS: CitizenProfileKey[] = [
  "age",
  "gender",
  "state",
  "residence",
  "caste",
  "annualIncome",
  "bpl",
  "disability",
  "isStudent",
  "occupation",
];

function Chip({ children, tone = "slate" }: { children: ReactNode; tone?: "slate" | "emerald" | "amber" | "rose" | "sky" | "violet" }) {
  const tones = {
    slate: "bg-slate-100 text-slate-700 border-slate-200",
    emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
    amber: "bg-amber-50 text-amber-800 border-amber-200",
    rose: "bg-rose-50 text-rose-800 border-rose-200",
    sky: "bg-sky-50 text-sky-800 border-sky-200",
    violet: "bg-violet-50 text-violet-800 border-violet-200",
  } as const;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
}

function SourceLinks({ evidence, officialUrl }: { evidence: Evidence[]; officialUrl?: string }) {
  const urls = Array.from(new Set([...(officialUrl && officialUrl.startsWith("https://") ? [officialUrl] : []), ...evidence.map((e) => e.sourceUrl)]));
  if (urls.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {urls.slice(0, 3).map((u) => (
        <a
          key={u}
          href={u}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 hover:underline"
        >
          <ExternalLink className="h-3 w-3" />
          {new URL(u).hostname}
        </a>
      ))}
    </div>
  );
}

function EvidenceQuotes({ evidence, sourceLabel }: { evidence: Evidence[]; sourceLabel: string }) {
  if (evidence.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1.5">
      {evidence.map((e, i) => (
        <li key={`${e.sourceUrl}-${i}`} className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
          <span className="italic">“{e.quote}”</span>{" "}
          <a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-sky-700 hover:underline">
            {sourceLabel}
          </a>
        </li>
      ))}
    </ul>
  );
}

function ManualChecks({ s, heading }: { s: SchemeBenefitView; heading: string }) {
  const checks = s.eligibility.manualChecks;
  if (checks.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
      <li className="text-[11px] font-bold text-amber-900">{heading}</li>
      {checks.map((m) => (
        <li key={m.criterionId} className="text-[11px] text-amber-900">
          <span className="font-semibold">{m.label}:</span> {m.note}
        </li>
      ))}
    </ul>
  );
}

export function BenefitStackPage() {
  const { profile, revision, updateProfile } = useCitizenProfile();
  const { language, t } = useLanguage();
  const [mode, setMode] = useState<Mode>("real");
  const [horizon, setHorizon] = useState<Horizon>(12);
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null);
  const [result, setResult] = useState<BenefitStackResult | null>(null);
  const [resultKey, setResultKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAllFacts, setShowAllFacts] = useState(false);
  const [showIneligible, setShowIneligible] = useState(false);
  const [showMethod, setShowMethod] = useState(false);

  const bs = t.benefitStack;

  const amountLabel = (s: SchemeBenefitView): string => {
    if (!s.amount) return bs.notVerifiedAmount;
    const a = s.amount.min === s.amount.max ? inr(s.amount.min) : `${inr(s.amount.min)}–${inr(s.amount.max)}`;
    return `${a} ${bs.frequencies[s.frequency]}`;
  };

  const renderSchemeMeta = (s: SchemeBenefitView) => (
    <div className="mt-2 flex flex-wrap items-center gap-1.5">
      <Chip tone="sky">{bs.kinds[s.kind]}</Chip>
      <Chip>{amountLabel(s)}</Chip>
      {s.horizonValue !== null && (
        <Chip tone="emerald">
          {inr(s.horizonValue)}
          {s.horizonValueMax !== null && s.horizonValueMax > s.horizonValue ? `–${inr(s.horizonValueMax)}` : ""} {bs.overShort} {horizon} {bs.moShort}
        </Chip>
      )}
      <Chip>{s.recipientScope === "HOUSEHOLD" ? bs.householdBenefit : bs.individualBenefit}</Chip>
      {s.centralShareOnly && <Chip tone="violet">{bs.centralShareOnly}</Chip>}
      {s.dataset === "SYNTHETIC" && <Chip tone="amber">{bs.syntheticTag}</Chip>}
    </div>
  );

  const seqRef = useRef(0);
  const inputKey = useMemo(
    () => JSON.stringify({ mode, horizon, selectedIds, profile: mode === "real" ? profile : null }),
    [mode, horizon, selectedIds, profile]
  );

  // Switching dataset invalidates any manual selection (ids belong to one catalogue).
  useEffect(() => {
    setSelectedIds(null);
    setResult(null);
    setResultKey(null);
  }, [mode]);

  useEffect(() => {
    const seq = ++seqRef.current;
    const controller = new AbortController();
    const key = inputKey;
    setLoading(true);
    setError(null);

    const timer = window.setTimeout(() => {
      const request =
        mode === "real"
          ? evaluateBenefitStack({ profile, horizonMonths: horizon, selectedIds: selectedIds ?? undefined }, controller.signal)
          : runBenefitStackDemo({ horizonMonths: horizon, selectedIds: selectedIds ?? undefined }, controller.signal);

      request
        .then((data) => {
          if (seq !== seqRef.current) return;
          setResult(data);
          setResultKey(key);
          setLoading(false);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted || seq !== seqRef.current) return;
          setError(err instanceof Error ? err.message : "BenefitStack calculation failed");
          setLoading(false);
        });
    }, 250);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [inputKey, revision]);

  const stale = result !== null && resultKey !== inputKey;
  const byId = useMemo(() => new Map((result?.candidates ?? []).map((c) => [c.id, c])), [result]);
  const nameOf = (id: string) => byId.get(id)?.shortName ?? id;
  const activeSelection = selectedIds ?? result?.recommended.schemeIds ?? [];

  const toggle = (id: string) => {
    const base = selectedIds ?? result?.recommended.schemeIds ?? [];
    setSelectedIds(base.includes(id) ? base.filter((x) => x !== id) : [...base, id]);
  };

  const missingFacts = useMemo(() => {
    const map = new Map<CitizenProfileKey, { question: string; schemes: string[] }>();
    for (const n of result?.needsInformation ?? []) {
      for (const m of n.missingFacts) {
        const entry = map.get(m.fact) ?? { question: m.question, schemes: [] };
        entry.schemes.push(n.scheme.shortName);
        map.set(m.fact, entry);
      }
    }
    return Array.from(map, ([fact, v]) => ({ fact, ...v })).sort((a, b) => b.schemes.length - a.schemes.length);
  }, [result]);

  const rec = result?.recommended;
  const manual = result?.manualSelection;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
            <Layers className="h-3.5 w-3.5" />
            {bs.badge}
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
            {bs.title}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{bs.subtitle}</p>
        </div>
        <div className="flex shrink-0 rounded-xl border border-slate-200 bg-white p-1 text-sm font-semibold" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "real"}
            onClick={() => setMode("real")}
            className={`rounded-lg px-4 py-2 transition cursor-pointer ${mode === "real" ? "bg-emerald-600 text-white" : "text-slate-600 hover:bg-slate-50"}`}
          >
            {bs.myBenefitsTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "demo"}
            onClick={() => setMode("demo")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 transition cursor-pointer ${mode === "demo" ? "bg-amber-500 text-white" : "text-slate-600 hover:bg-slate-50"}`}
          >
            <FlaskConical className="h-4 w-4" />
            {bs.demoTab}
          </button>
        </div>
      </div>

      {mode === "demo" && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-bold">{bs.demoBannerTitle}</p>
            <p className="mt-0.5 text-xs">{bs.demoBannerDesc}</p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left column: shared profile */}
        {mode === "real" && (
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">{bs.yourProfileHeading}</h2>
                <Link to="/eligibility" className="text-xs font-semibold text-emerald-700 hover:underline">
                  {bs.eligibilityWizardLink}
                </Link>
              </div>
              <p className="mt-1 text-xs text-slate-500">{bs.profileSyncSub}</p>

              {missingFacts.length > 0 && (
                <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-sky-900">
                    <CircleHelp className="h-4 w-4" />
                    {bs.unlockMoreTitle}
                  </p>
                  <ul className="mt-3 space-y-3">
                    {missingFacts.slice(0, 6).map((m) => (
                      <li key={m.fact}>
                        <p className="text-xs font-semibold text-slate-800">{m.question}</p>
                        <p className="mb-1.5 text-[11px] text-slate-500">
                          {bs.decidesPrefix} {m.schemes.join(", ")}
                        </p>
                        <FactInput fact={m.fact} profile={profile} onChange={updateProfile} compact />
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {(showAllFacts ? (Object.keys(FACT_SPECS) as CitizenProfileKey[]) : BASIC_FACTS).map((fact) => (
                  <div key={fact} className="grid grid-cols-5 items-center gap-2">
                    <label className="col-span-2 text-[11px] font-semibold text-slate-600">
                      {getFactLabel(fact, language)}
                    </label>
                    <div className="col-span-3">
                      <FactInput fact={fact} profile={profile} onChange={updateProfile} compact />
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowAllFacts((v) => !v)}
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ChevronDown className={`h-3.5 w-3.5 transition ${showAllFacts ? "rotate-180" : ""}`} />
                {showAllFacts ? bs.showFewerFacts : bs.showAllFacts}
              </button>
            </div>
          </aside>
        )}

        {/* Right column: results */}
        <section className={`space-y-5 ${mode === "real" ? "lg:col-span-8" : "lg:col-span-12"}`} aria-busy={loading}>
          {/* Horizon + status bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span>{bs.timeHorizon}</span>
              <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
                {([12, 36, 60] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHorizon(h)}
                    aria-pressed={horizon === h}
                    className={`rounded-md px-3 py-1 cursor-pointer ${horizon === h ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-50"}`}
                  >
                    {h / 12} {h === 12 ? bs.yearSingular : bs.yearPlural}
                  </button>
                ))}
              </div>
            </div>
            {loading && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {bs.recalculating}
              </span>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!result && !error && (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> {bs.calculating}
            </div>
          )}

          {result && rec && (
            <div className={`space-y-5 transition-opacity ${stale ? "opacity-60" : ""}`}>
              {stale && (
                <p className="text-xs font-semibold text-amber-700">{bs.staleNotice}</p>
              )}

              {/* Summary */}
              <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 shadow-sm">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                      {result.dataset === "SYNTHETIC" ? bs.synthOptLabel : bs.confirmedAssistLabel}
                    </p>
                    <p className="mt-1 text-4xl font-extrabold text-slate-900">{inr(rec.total)}</p>
                    <p className="mt-1 text-sm text-slate-600">
                      {bs.overMonthsPrefix} {horizon} {bs.monthsLabel} {rec.schemeIds.length}{" "}
                      {rec.schemeIds.length === 1 ? bs.schemeSingular : bs.schemePlural}
                      {rec.oneTimeTotal > 0 && ` · ${inr(rec.recurringTotal)} ${bs.recurringLabel} + ${inr(rec.oneTimeTotal)} ${bs.oneTimeLabel}`}
                    </p>
                  </div>
                  <div className="flex flex-col items-start gap-2 sm:items-end">
                    {rec.optimality === "PROVEN_OPTIMAL" ? (
                      <Chip tone="emerald">
                        <ShieldCheck className="h-3.5 w-3.5" /> {bs.provenOptimal}
                      </Chip>
                    ) : (
                      <Chip tone="amber">
                        <AlertTriangle className="h-3.5 w-3.5" /> {bs.bestFoundLabel} ({bs.boundLabel} {inr(rec.upperBound)})
                      </Chip>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowMethod((v) => !v)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      <Info className="h-3.5 w-3.5" /> {bs.howCalculated}
                    </button>
                  </div>
                </div>
                {rec.capReductions.length > 0 && (
                  <ul className="mt-3 space-y-1 text-xs text-slate-700">
                    {rec.capReductions.map((c) => (
                      <li key={c.capId}>
                        {bs.combinedLimitPrefix} −{inr(c.reduction)} — {c.reason}
                      </li>
                    ))}
                  </ul>
                )}
                {rec.total === 0 && result.dataset === "CURATED" && (
                  <p className="mt-3 rounded-xl bg-white/70 px-3 py-2 text-xs text-slate-700">
                    {bs.noCashConfirmed}
                  </p>
                )}
                {showMethod && (
                  <div className="mt-4 space-y-1.5 rounded-xl bg-white/80 p-3 text-xs text-slate-600">
                    <p>
                      <span className="font-semibold text-slate-800">{bs.objectiveLabel}</span> {result.objective}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">{bs.algorithmLabel}</span> {rec.algorithm}. {bs.exploredNodesPrefix}{" "}
                      {rec.nodesExplored.toLocaleString("en-IN")} {bs.exploredNodesSuffix}
                    </p>
                    <p>
                      <span className="font-semibold text-slate-800">{bs.compatibilityLabel}</span> {bs.compatibilityDesc}
                    </p>
                  </div>
                )}
              </div>

              {result.potentialIfVerified && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-amber-900">
                  <p className="flex items-center gap-1.5 font-bold">
                    <Scale className="h-4 w-4" />
                    {bs.upToMorePrefix} {inr(result.potentialIfVerified.additional)} {bs.upToMoreSuffix}
                  </p>
                  <ul className="mt-2 space-y-1 text-xs">
                    {result.potentialIfVerified.unverifiedPairs.map((p) => (
                      <li key={`${p.a}-${p.b}`}>
                        {nameOf(p.a)} + {nameOf(p.b)} — {p.reason}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px]">{bs.notIncludedWarning}</p>
                </div>
              )}

              {/* Combination builder */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    {selectedIds === null ? bs.recommendedCombo : bs.yourSelectedCombo}
                  </h2>
                  {selectedIds !== null && (
                    <button
                      type="button"
                      onClick={() => setSelectedIds(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> {bs.backRecommended}
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">{bs.comboHelpText}</p>

                {manual && (
                  <div
                    className={`mt-4 rounded-xl border px-4 py-3 text-sm ${
                      manual.status === "INFEASIBLE"
                        ? "border-rose-200 bg-rose-50 text-rose-900"
                        : manual.status === "FEASIBLE_UNVERIFIED"
                          ? "border-amber-200 bg-amber-50 text-amber-900"
                          : "border-emerald-200 bg-emerald-50 text-emerald-900"
                    }`}
                  >
                    <p className="font-bold">
                      {manual.status === "INFEASIBLE"
                        ? bs.infeasibleMsg
                        : manual.status === "FEASIBLE_UNVERIFIED"
                          ? `${inr(manual.total)} — ${bs.feasibleUnverifiedSuffix}`
                          : `${inr(manual.total)} — ${bs.feasibleConfirmedSuffix}`}
                    </p>
                    {manual.status !== "INFEASIBLE" && manual.differenceFromRecommended !== 0 && (
                      <p className="mt-0.5 text-xs">
                        {manual.differenceFromRecommended < 0
                          ? `${inr(-manual.differenceFromRecommended)} ${bs.diffLessSuffix}`
                          : `${inr(manual.differenceFromRecommended)} ${bs.diffMoreSuffix}`}
                      </p>
                    )}
                    {manual.violations.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs">
                        {manual.violations.map((v, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            {v.type === "UNKNOWN_PAIR" ? (
                              <CircleHelp className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            ) : (
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            )}
                            <span>
                              <span className="font-semibold">{v.ids.map(nameOf).join(" + ")}:</span> {v.message}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                {result.candidates.length === 0 ? (
                  <p className="mt-4 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    {bs.noCashCandidates}
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-slate-100">
                    {result.candidates.map((c) => {
                      const checked = activeSelection.includes(c.id);
                      const exclusion = result.excluded.find((e) => e.schemeId === c.id);
                      return (
                        <li key={c.id} className="py-3">
                          <div className="flex items-start gap-3">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggle(c.id)}
                              aria-label={`Include ${c.name}`}
                              className="mt-1 h-4 w-4 cursor-pointer accent-emerald-600"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-semibold text-slate-900">{c.name}</p>
                                {c.inRecommended && (
                                  <Chip tone="emerald">
                                    <CheckCircle2 className="h-3 w-3" /> {bs.recommendedTag}
                                  </Chip>
                                )}
                              </div>
                              <p className="text-xs text-slate-500">{c.ministry}</p>
                              {renderSchemeMeta(c)}
                              {c.paymentNote && <p className="mt-1.5 text-[11px] text-slate-500">{c.paymentNote}</p>}
                              {exclusion && !c.inRecommended && (
                                <ul className="mt-2 space-y-1">
                                  {exclusion.reasons.map((r, i) => (
                                    <li key={i} className="flex items-start gap-1.5 text-xs text-rose-800">
                                      <Ban className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                      <span>
                                        {bs.leftOutPrefix}
                                        {r.relatedIds.length > 0 && ` (${bs.withPrefix} ${r.relatedIds.map(nameOf).join(", ")})`}: {r.message}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              )}
                              <div className="mt-2 flex flex-wrap items-center gap-3">
                                <SourceLinks evidence={c.benefitEvidence} officialUrl={c.officialUrl} />
                                {c.inDirectory && c.myschemeSlug && (
                                  <Link to={`/schemes/${c.myschemeSlug}`} className="text-[11px] font-semibold text-emerald-700 hover:underline">
                                    {bs.schemeDetailsLink}
                                  </Link>
                                )}
                              </div>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {result.groupLimits.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-slate-100 pt-3">
                    {result.groupLimits.map((g) => (
                      <p key={g.id} className="text-[11px] text-slate-600">
                        <span className="font-semibold">{bs.rulePrefix}</span> {bs.atMostPrefix} {g.maxSelected} {bs.ofText} {g.memberIds.map(nameOf).join(", ")} —{" "}
                        {g.reason}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              {/* Conditional / verification required */}
              {(result.conditionalOpportunities.length > 0 || result.requiresVerification.length > 0) && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-base font-bold text-slate-900">{bs.conditionalHeading}</h2>
                  <p className="mt-1 text-xs text-slate-500">{bs.conditionalSub}</p>
                  <ul className="mt-3 space-y-3">
                    {[...result.conditionalOpportunities, ...result.requiresVerification].map(({ scheme, reason }) => (
                      <li key={scheme.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                        <p className="font-semibold text-slate-900">{scheme.name}</p>
                        <p className="mt-0.5 text-xs text-amber-800">{reason}</p>
                        {renderSchemeMeta(scheme)}
                        <ManualChecks s={scheme} heading={bs.confirmBeforeApplying} />
                        {scheme.notes.length > 0 && <p className="mt-2 text-[11px] text-slate-500">{scheme.notes[0]}</p>}
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <SourceLinks evidence={scheme.benefitEvidence} officialUrl={scheme.officialUrl} />
                          {scheme.inDirectory && scheme.myschemeSlug && (
                            <Link to={`/schemes/${scheme.myschemeSlug}`} className="text-[11px] font-semibold text-emerald-700 hover:underline">
                              {bs.schemeDetailsLink}
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Needs information */}
              {result.needsInformation.length > 0 && (
                <div className="rounded-2xl border border-sky-200 bg-white p-5 shadow-sm">
                  <h2 className="text-base font-bold text-slate-900">{bs.waitingHeading}</h2>
                  <p className="mt-1 text-xs text-slate-500">{bs.waitingSub}</p>
                  <ul className="mt-3 space-y-2">
                    {result.needsInformation.map(({ scheme, missingFacts: mf }) => (
                      <li key={scheme.id} className="rounded-xl border border-slate-100 p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-slate-900">{scheme.name}</p>
                          <span className="text-xs font-semibold text-slate-600">{amountLabel(scheme)}</span>
                        </div>
                        <p className="mt-1 text-xs text-sky-800">
                          {bs.needsPrefix} {mf.map((m) => getFactLabel(m.fact, language)).join(" · ")}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Non-cash */}
              {result.nonCash.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-base font-bold text-slate-900">{bs.nonCashHeading}</h2>
                  <ul className="mt-3 space-y-3">
                    {result.nonCash.map(({ scheme, reason }) => (
                      <li key={scheme.id} className="rounded-xl border border-slate-100 p-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-slate-900">{scheme.name}</p>
                          <Chip tone="sky">{bs.kinds[scheme.kind]}</Chip>
                        </div>
                        {scheme.nonCashDescription && <p className="mt-1 text-sm text-slate-700">{scheme.nonCashDescription}</p>}
                        <p className="mt-1 text-[11px] text-slate-500">{reason}</p>
                        <ManualChecks s={scheme} heading={bs.confirmBeforeApplying} />
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <SourceLinks evidence={scheme.benefitEvidence} officialUrl={scheme.officialUrl} />
                          {scheme.inDirectory && scheme.myschemeSlug && (
                            <Link to={`/schemes/${scheme.myschemeSlug}`} className="text-[11px] font-semibold text-emerald-700 hover:underline">
                              {bs.schemeDetailsLink}
                            </Link>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Not eligible */}
              {result.notEligible.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setShowIneligible((v) => !v)}
                    className="flex w-full items-center justify-between text-left cursor-pointer"
                  >
                    <h2 className="text-base font-bold text-slate-900">
                      {bs.notEligibleHeading} ({result.notEligible.length})
                    </h2>
                    <ChevronDown className={`h-4 w-4 text-slate-500 transition ${showIneligible ? "rotate-180" : ""}`} />
                  </button>
                  {showIneligible && (
                    <ul className="mt-3 space-y-3">
                      {result.notEligible.map(({ scheme, failures, resolvable }) => (
                        <li key={scheme.id} className="rounded-xl border border-slate-100 p-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-slate-900">{scheme.name}</p>
                            {resolvable ? <Chip tone="amber">{bs.resolvableTag}</Chip> : <Chip tone="rose">{bs.notEligibleTag}</Chip>}
                          </div>
                          <ul className="mt-1.5 space-y-1">
                            {failures.map((f) => (
                              <li key={f.criterionId} className="text-xs text-slate-700">
                                <span className="font-semibold">{f.label}:</span> {f.explanation}
                                <EvidenceQuotes evidence={f.evidence.slice(0, 1)} sourceLabel={bs.sourceLink} />
                              </li>
                            ))}
                          </ul>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Coverage */}
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                <p className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Sparkles className="h-3.5 w-3.5" /> {bs.dataCoverageHeading}
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-5">
                  {result.coverage.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                  {result.dataset === "CURATED" && (
                    <li>
                      {bs.cataloguePrefix} {result.catalogueVersion}, {bs.lastVerifiedPrefix}{" "}
                      {result.coverage.lastVerifiedOn.join(", ")}.
                    </li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
