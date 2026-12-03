import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  CheckSquare,
  ExternalLink,
  FileText,
  Globe,
  Gift,
  ListChecks,
  LogIn,
  MapPin,
  Plus,
  ShieldCheck,
  Square,
} from "lucide-react";
import { fetchSchemeBySlug } from "../api/client";
import { RichContent } from "../components/RichContent";
import { SchemeCard } from "../components/SchemeCard";
import { useAuth } from "../context/AuthContext";
import { SchemeDetail } from "../types/scheme";

export function SchemeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, userDocuments, addDocument } = useAuth();
  const [scheme, setScheme] = useState<SchemeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkedDocs, setCheckedDocs] = useState<Record<number, boolean>>({});
  const [addingDoc, setAddingDoc] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setCheckedDocs({});

    fetchSchemeBySlug(slug)
      .then((data) => {
        if (!cancelled) setScheme(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load scheme");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug, userDocuments.length]);

  const handleQuickAddDoc = async (docName: string) => {
    const key = `raw:${docName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "")}`;
    setAddingDoc(docName);
    try {
      await addDocument({ docKey: key, docLabel: docName, isCustom: true });
    } finally {
      setAddingDoc(null);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-44 animate-pulse rounded-2xl bg-white border border-slate-200 p-8" />
      </div>
    );
  }

  if (error || !scheme) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Scheme Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">{error ?? "Unable to locate this scheme."}</p>
        <Link
          to="/schemes"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Directory
        </Link>
      </div>
    );
  }

  const org = scheme.ministry || scheme.department;
  const { ageMin, ageMax, gender, caste, incomeMax, residence, disability, bpl } =
    scheme.eligibilitySummary;

  const readyDocsCount = Object.values(checkedDocs).filter(Boolean).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-emerald-700">
          Home
        </Link>
        <span>/</span>
        <Link to="/schemes" className="hover:text-emerald-700">
          Schemes
        </Link>
        <span>/</span>
        <span className="font-medium text-slate-800 truncate max-w-md">{scheme.name}</span>
      </div>

      {/* Scheme Hero Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-semibold ${
              scheme.level === "Central"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            {scheme.level === "Central" ? (
              <Globe className="h-3.5 w-3.5" />
            ) : (
              <MapPin className="h-3.5 w-3.5" />
            )}
            {scheme.level} — {scheme.state}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
            Mode: {scheme.applicationMode}
          </span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
            {scheme.benefitType}
          </span>
        </div>

        <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-slate-900">
          {scheme.name}
        </h1>

        {org && (
          <p className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-600">
            <Building2 className="h-4 w-4 text-slate-400" />
            {org}
          </p>
        )}

        {scheme.categories.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {scheme.categories.map((cat) => (
              <Link
                key={cat}
                to={`/schemes?category=${encodeURIComponent(cat)}`}
                className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
              >
                {cat}
              </Link>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {scheme.applyUrl && (
            <a
              href={scheme.applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              Apply on Official Portal
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <a
            href={scheme.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            View on myScheme.gov.in
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Main Content + Right Summary Column */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Jump Nav (Desktop) */}
        <div className="hidden lg:block lg:col-span-3">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="px-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              On This Page
            </p>
            <nav className="mt-3 space-y-1 text-sm font-medium">
              {[
                { href: "#overview", label: "Details / Overview" },
                { href: "#benefits", label: "Benefits" },
                { href: "#eligibility", label: "Eligibility Criteria" },
                { href: "#process", label: "Application Process" },
                { href: "#documents", label: "Documents Required" },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                >
                  {item.label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        {/* Center Details */}
        <div className="lg:col-span-6 space-y-6">
          <section
            id="overview"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FileText className="h-5 w-5 text-emerald-600" />
              <h2>Details</h2>
            </div>
            <div className="mt-3">
              <RichContent text={scheme.description} />
            </div>
          </section>

          <section
            id="benefits"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Gift className="h-5 w-5 text-emerald-600" />
              <h2>Benefits</h2>
            </div>
            <div className="mt-3">
              <RichContent text={scheme.benefits} />
            </div>
          </section>

          <section
            id="eligibility"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h2>Eligibility Criteria</h2>
            </div>
            <div className="mt-3">
              <RichContent text={scheme.eligibilityText} />
            </div>
          </section>

          <section
            id="process"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ListChecks className="h-5 w-5 text-emerald-600" />
              <h2>Application Process</h2>
            </div>
            <div className="mt-3">
              <RichContent text={scheme.applicationProcess} />
            </div>
          </section>

          <section
            id="documents"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">Documents Required</h2>
              {scheme.documentsRequired.length > 0 && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {scheme.documentComparison
                    ? `${scheme.documentComparison.haveCount} / ${scheme.documentComparison.totalRequired} in your list`
                    : `${readyDocsCount} / ${scheme.documentsRequired.length} checked`}
                </span>
              )}
            </div>

            {user && scheme.documentComparison && scheme.documentComparison.totalRequired > 0 ? (
              <div className="space-y-4">
                {scheme.documentComparison.inYourList.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Documents in Your List ({scheme.documentComparison.inYourList.length})
                    </p>
                    <ul className="space-y-1.5 text-sm text-emerald-950">
                      {scheme.documentComparison.inYourList.map((item) => (
                        <li key={item.requiredDoc} className="flex items-start justify-between gap-2">
                          <span>✓ {item.requiredDoc}</span>
                          <span className="text-xs text-emerald-700 shrink-0">
                            Matched: {item.matchedUserDoc}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {scheme.documentComparison.notInYourList.length > 0 && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-2 flex items-center gap-1.5">
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                      Needed — Not in Your List ({scheme.documentComparison.notInYourList.length})
                    </p>
                    <ul className="space-y-2 text-sm text-amber-950">
                      {scheme.documentComparison.notInYourList.map((docName) => (
                        <li key={docName} className="flex items-center justify-between gap-2">
                          <span>• {docName}</span>
                          <button
                            type="button"
                            disabled={addingDoc === docName}
                            onClick={() => void handleQuickAddDoc(docName)}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 hover:bg-amber-100 shrink-0 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                            {addingDoc === docName ? "Adding..." : "I have this"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              !user &&
              scheme.documentsRequired.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <span>
                    Log in and save your documents to see which requirements are already in
                    your list vs. missing.
                  </span>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white shrink-0"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    Log In
                  </Link>
                </div>
              )
            )}

            {scheme.documentsRequired.length > 0 && !user ? (
              <ul className="mt-4 space-y-2">
                {scheme.documentsRequired.map((doc, idx) => {
                  const checked = Boolean(checkedDocs[idx]);
                  return (
                    <li key={`${doc}-${idx}`}>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckedDocs((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-sm transition cursor-pointer ${
                          checked
                            ? "border-emerald-300 bg-emerald-50/70 text-emerald-900"
                            : "border-slate-200 bg-slate-50/60 text-slate-700 hover:bg-slate-100/70"
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span>{doc}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : scheme.documentsRequired.length === 0 ? (
              <div className="mt-3">
                <RichContent
                  text={scheme.documentsRequiredRaw}
                  emptyFallback="No specific documents listed. Check the official portal guidelines."
                />
              </div>
            ) : null}
          </section>
        </div>

        {/* Right Quick Snapshot */}
        <div className="lg:col-span-3 space-y-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              Eligibility Snapshot
            </h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Age Limit</dt>
                <dd className="font-semibold text-slate-900">
                  {ageMin !== null || ageMax !== null
                    ? `${ageMin ?? 0} – ${ageMax ?? "Any"} yrs`
                    : "All Ages"}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Gender</dt>
                <dd className="font-semibold text-slate-900 capitalize">{gender}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Social Category</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {caste.length > 0 ? caste.join(", ") : "All Categories"}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Income Ceiling</dt>
                <dd className="font-semibold text-slate-900">
                  {incomeMax !== null
                    ? `≤ ₹${incomeMax.toLocaleString("en-IN")}`
                    : "No Cap Listed"}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Residence</dt>
                <dd className="font-semibold text-slate-900 capitalize">{residence}</dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Differently Abled</dt>
                <dd className="font-semibold text-slate-900">
                  {disability ? "Targeted / Eligible" : "General"}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">BPL Focused</dt>
                <dd className="font-semibold text-slate-900">{bpl ? "Yes" : "No"}</dd>
              </div>
            </dl>

            <Link
              to="/eligibility"
              className="mt-5 block w-full rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-slate-800"
            >
              Check Your Overall Eligibility
            </Link>
          </div>
        </div>
      </div>

      {/* Related Schemes */}
      {scheme.relatedSchemes.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-extrabold text-slate-900">Related Schemes</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {scheme.relatedSchemes.map((rel) => (
              <SchemeCard key={rel.slug} scheme={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
