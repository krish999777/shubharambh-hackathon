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
  Languages,
  ListChecks,
  LogIn,
  MapPin,
  Plus,
  ShieldCheck,
  Square,
} from "lucide-react";
import { fetchSchemeBySlug, fetchSchemeTranslation } from "../api/client";
import { RichContent } from "../components/RichContent";
import { SchemeCard } from "../components/SchemeCard";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import {
  tBenefit,
  tCategory,
  tGender,
  tLevel,
  tMode,
  tResidence,
  tState,
} from "../i18n/taxonomies";
import { SchemeDetail, TranslatedSchemeDetail } from "../types/scheme";

export function SchemeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { user, userDocuments, addDocument } = useAuth();
  const { language, t } = useLanguage();
  const [scheme, setScheme] = useState<SchemeDetail | null>(null);
  const [translation, setTranslation] = useState<TranslatedSchemeDetail | null>(null);
  const [translating, setTranslating] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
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
    setTranslation(null);
    setTranslating(false);
    setShowOriginal(false);

    fetchSchemeBySlug(slug, language)
      .then((data) => {
        if (cancelled) return;
        setScheme(data);
        setLoading(false);

        if ((language === "hi" || language === "mr") && !data.isTranslated) {
          setTranslating(true);
          fetchSchemeTranslation(slug, language)
            .then((tr) => {
              if (!cancelled) setTranslation(tr);
            })
            .catch((err) => console.warn("Scheme translation unavailable:", err))
            .finally(() => {
              if (!cancelled) setTranslating(false);
            });
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load scheme");
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug, userDocuments.length, language]);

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
        <h1 className="text-2xl font-bold text-slate-900">{t.detail.notFoundTitle}</h1>
        <p className="mt-2 text-sm text-slate-600">{error ?? t.detail.notFoundDesc}</p>
        <Link
          to="/schemes"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.detail.backToDirectory}
        </Link>
      </div>
    );
  }

  const useTranslated = !showOriginal && (translation !== null || Boolean(scheme.isTranslated));
  const displayName = !showOriginal && translation ? translation.name : scheme.name;
  const displayOrg =
    !showOriginal && translation
      ? translation.ministry || translation.department || scheme.ministry || scheme.department
      : scheme.ministry || scheme.department;
  const displayDescription =
    !showOriginal && translation ? translation.description : scheme.description;
  const displayBenefits =
    !showOriginal && translation ? translation.benefits : scheme.benefits;
  const displayEligibility =
    !showOriginal && translation ? translation.eligibilityText : scheme.eligibilityText;
  const displayProcess =
    !showOriginal && translation ? translation.applicationProcess : scheme.applicationProcess;
  const displayDocuments =
    !showOriginal && translation && translation.documentsRequired.length > 0
      ? translation.documentsRequired
      : scheme.documentsRequired;
  const displayDocumentsRaw =
    !showOriginal && translation
      ? translation.documentsRequiredRaw
      : scheme.documentsRequiredRaw;

  const { ageMin, ageMax, gender, caste, incomeMax, residence, disability, bpl } =
    scheme.eligibilitySummary;

  const readyDocsCount = Object.values(checkedDocs).filter(Boolean).length;
  const inListHeaderCount = scheme.documentComparison
    ? t.common.inYourListCount
        .replace("{have}", String(scheme.documentComparison.haveCount))
        .replace("{total}", String(scheme.documentComparison.totalRequired))
    : `${readyDocsCount} / ${displayDocuments.length} ${t.detail.checkedSuffix}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <Link to="/" className="hover:text-emerald-700">
          {t.nav.home}
        </Link>
        <span>/</span>
        <Link to="/schemes" className="hover:text-emerald-700">
          {t.nav.allSchemes}
        </Link>
        <span>/</span>
        <span className="font-medium text-slate-800 truncate max-w-md">{displayName}</span>
      </div>

      {/* Translation Status Strip */}
      {language !== "en" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-4 py-2.5 text-xs text-indigo-900">
          <div className="flex items-center gap-2 font-medium">
            <Languages className="h-4 w-4 text-indigo-600 shrink-0" />
            <span>
              {translating
                ? t.detail.translatingNotice
                : t.detail.showingTranslatedNotice}
            </span>
          </div>
          {!translating && (translation || scheme.isTranslated) && (
            <button
              type="button"
              onClick={() => setShowOriginal((prev) => !prev)}
              className="rounded-lg border border-indigo-300 bg-white px-3 py-1 font-bold text-indigo-900 hover:bg-indigo-100 cursor-pointer"
            >
              {showOriginal ? t.detail.showTranslatedBtn : t.detail.showOriginalBtn}
            </button>
          )}
        </div>
      )}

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
            {tLevel(scheme.level, language)} — {tState(scheme.state, language)}
          </span>
          <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold text-slate-700">
            {t.detail.modePrefix} {tMode(scheme.applicationMode, language)}
          </span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
            {tBenefit(scheme.benefitType, language)}
          </span>
        </div>

        <h1 className="mt-4 text-2xl sm:text-3xl font-extrabold text-slate-900">
          {displayName}
        </h1>
        {useTranslated && scheme.name !== displayName && (
          <p className="mt-1 text-xs font-medium text-slate-500">{scheme.name}</p>
        )}

        {displayOrg && (
          <p className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-600">
            <Building2 className="h-4 w-4 text-slate-400" />
            {displayOrg}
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
                {tCategory(cat, language)}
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
              {t.detail.applyPortal}
              <ExternalLink className="h-4 w-4" />
            </a>
          )}
          <a
            href={scheme.officialUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
          >
            {t.detail.viewOfficial}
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
              {t.detail.onThisPage}
            </p>
            <nav className="mt-3 space-y-1 text-sm font-medium">
              {[
                { href: "#overview", label: t.detail.navOverview },
                { href: "#benefits", label: t.detail.navBenefits },
                { href: "#eligibility", label: t.detail.navEligibility },
                { href: "#process", label: t.detail.navProcess },
                { href: "#documents", label: t.detail.navDocuments },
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
              <h2>{t.detail.secDetails}</h2>
            </div>
            <div className="mt-3">
              <RichContent text={displayDescription} />
            </div>
          </section>

          <section
            id="benefits"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <Gift className="h-5 w-5 text-emerald-600" />
              <h2>{t.detail.secBenefits}</h2>
            </div>
            <div className="mt-3">
              <RichContent text={displayBenefits} />
            </div>
          </section>

          <section
            id="eligibility"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <h2>{t.detail.secEligibility}</h2>
            </div>
            <div className="mt-3">
              <RichContent text={displayEligibility} />
            </div>
          </section>

          <section
            id="process"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <ListChecks className="h-5 w-5 text-emerald-600" />
              <h2>{t.detail.secProcess}</h2>
            </div>
            <div className="mt-3">
              <RichContent text={displayProcess} />
            </div>
          </section>

          <section
            id="documents"
            className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-slate-900">{t.detail.secDocuments}</h2>
              {displayDocuments.length > 0 && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {inListHeaderCount}
                </span>
              )}
            </div>

            {user && scheme.documentComparison && scheme.documentComparison.totalRequired > 0 ? (
              <div className="space-y-4">
                {scheme.documentComparison.inYourList.length > 0 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-900 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      {t.detail.docsInListTitle} ({scheme.documentComparison.inYourList.length})
                    </p>
                    <ul className="space-y-1.5 text-sm text-emerald-950">
                      {scheme.documentComparison.inYourList.map((item) => (
                        <li key={item.requiredDoc} className="flex items-start justify-between gap-2">
                          <span>✓ {item.requiredDoc}</span>
                          <span className="text-xs text-emerald-700 shrink-0">
                            {t.detail.matchedPrefix} {item.matchedUserDoc}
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
                      {t.detail.docsMissingTitle} ({scheme.documentComparison.notInYourList.length})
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
                            {addingDoc === docName ? t.detail.addingDoc : t.detail.iHaveThis}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              !user &&
              displayDocuments.length > 0 && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                  <span>{t.detail.loginComparePrompt}</span>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white shrink-0"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    {t.nav.login}
                  </Link>
                </div>
              )
            )}

            {displayDocuments.length > 0 && !user ? (
              <ul className="mt-4 space-y-2">
                {displayDocuments.map((doc, idx) => {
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
            ) : displayDocuments.length === 0 ? (
              <div className="mt-3">
                <RichContent text={displayDocumentsRaw} emptyFallback={t.detail.noDocsListed} />
              </div>
            ) : null}
          </section>
        </div>

        {/* Right Quick Snapshot */}
        <div className="lg:col-span-3 space-y-5">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
              {t.detail.snapshotHeading}
            </h3>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{t.detail.ageLimit}</dt>
                <dd className="font-semibold text-slate-900">
                  {ageMin !== null || ageMax !== null
                    ? `${ageMin ?? 0} – ${ageMax ?? t.common.any} ${t.common.yrs}`
                    : t.detail.allAges}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{t.detail.gender}</dt>
                <dd className="font-semibold text-slate-900 capitalize">
                  {tGender(gender, language)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{t.detail.socialCategory}</dt>
                <dd className="font-semibold text-slate-900 text-right">
                  {caste.length > 0 ? caste.join(", ") : t.detail.allCategories}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{t.detail.incomeCeiling}</dt>
                <dd className="font-semibold text-slate-900">
                  {incomeMax !== null
                    ? `≤ ₹${incomeMax.toLocaleString("en-IN")}`
                    : t.detail.noCapListed}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{t.detail.residence}</dt>
                <dd className="font-semibold text-slate-900 capitalize">
                  {tResidence(residence, language)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2">
                <dt className="text-slate-500">{t.detail.differentlyAbled}</dt>
                <dd className="font-semibold text-slate-900">
                  {disability ? t.detail.targetedEligible : t.detail.general}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">{t.detail.bplFocused}</dt>
                <dd className="font-semibold text-slate-900">
                  {bpl ? t.common.yes : t.common.no}
                </dd>
              </div>
            </dl>

            <Link
              to="/eligibility"
              className="mt-5 block w-full rounded-xl bg-slate-900 px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-slate-800"
            >
              {t.detail.checkOverallBtn}
            </Link>
          </div>
        </div>
      </div>

      {/* Related Schemes */}
      {scheme.relatedSchemes.length > 0 && (
        <section className="mt-14">
          <h2 className="text-xl font-extrabold text-slate-900">{t.detail.relatedSchemes}</h2>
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
