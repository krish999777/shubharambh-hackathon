import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  Globe,
  MapPin,
  Tag,
} from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { tBenefit, tCategory, tGender, tMode, tState } from "../i18n/taxonomies";
import { SchemeDocumentComparison, SchemeSummary } from "../types/scheme";

interface SchemeCardProps {
  scheme: SchemeSummary;
  matchReasons?: string[];
  eligibilityPreview?: string;
  documentComparison?: SchemeDocumentComparison;
}

export function SchemeCard({
  scheme,
  matchReasons,
  eligibilityPreview,
  documentComparison,
}: SchemeCardProps) {
  const { language, t } = useLanguage();
  const org = scheme.ministry || scheme.department;
  const { ageMin, ageMax, gender, caste, incomeMax, disability, bpl } =
    scheme.eligibilitySummary;
  const docComp = documentComparison ?? scheme.documentComparison;

  const listCountLabel = docComp
    ? t.common.inYourListCount
        .replace("{have}", String(docComp.haveCount))
        .replace("{total}", String(docComp.totalRequired))
    : "";

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-emerald-300 hover:shadow-md">
      <div>
        {/* Top Metadata Badges */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
              scheme.level === "Central"
                ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            {scheme.level === "Central" ? (
              <Globe className="h-3 w-3" />
            ) : (
              <MapPin className="h-3 w-3" />
            )}
            {tState(scheme.state, language)}
          </span>

          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
            {tMode(scheme.applicationMode, language)}
          </span>

          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
            {tBenefit(scheme.benefitType, language)}
          </span>
        </div>

        {/* Title */}
        <h3 className="mt-3 text-lg font-bold leading-snug text-slate-900 group-hover:text-emerald-700 transition-colors">
          <Link to={`/schemes/${scheme.slug}`}>{scheme.name}</Link>
        </h3>

        {/* Nodal Ministry / Department */}
        {org && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="line-clamp-1">{org}</span>
          </p>
        )}

        {/* Description */}
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 line-clamp-3">
          {scheme.description || eligibilityPreview || t.card.defaultDesc}
        </p>

        {/* Match Reasons (shown in Eligibility Results) */}
        {matchReasons && matchReasons.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {matchReasons.map((reason) => (
              <span
                key={reason}
                className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-200/70"
              >
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                {reason}
              </span>
            ))}
          </div>
        )}

        {/* Saved User Document List Comparison */}
        {docComp && docComp.totalRequired > 0 && (
          <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs space-y-2">
            <div className="flex items-center justify-between font-bold text-slate-900">
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-emerald-700" />
                {t.card.docsNeeded}
              </span>
              <span>{listCountLabel}</span>
            </div>

            {docComp.inYourList.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-emerald-800 mb-1">
                  ✓ {t.card.inYourList}
                </p>
                <div className="flex flex-wrap gap-1">
                  {docComp.inYourList.slice(0, 3).map((d) => (
                    <span
                      key={d.requiredDoc}
                      className="rounded bg-emerald-100/80 px-1.5 py-0.5 text-[11px] font-medium text-emerald-900"
                    >
                      {d.requiredDoc}
                    </span>
                  ))}
                  {docComp.inYourList.length > 3 && (
                    <span className="text-[11px] text-emerald-800 font-medium">
                      +{docComp.inYourList.length - 3} {t.common.moreSuffix}
                    </span>
                  )}
                </div>
              </div>
            )}

            {docComp.notInYourList.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold text-amber-800 mb-1 flex items-center gap-1">
                  <AlertCircle className="h-3 w-3" />
                  {t.card.missingList}
                </p>
                <div className="flex flex-wrap gap-1">
                  {docComp.notInYourList.slice(0, 3).map((docName) => (
                    <span
                      key={docName}
                      className="rounded bg-amber-100/80 px-1.5 py-0.5 text-[11px] font-medium text-amber-900"
                    >
                      {docName}
                    </span>
                  ))}
                  {docComp.notInYourList.length > 3 && (
                    <span className="text-[11px] text-amber-900 font-medium">
                      +{docComp.notInYourList.length - 3} {t.common.moreSuffix}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Categories */}
        {scheme.categories.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {scheme.categories.slice(0, 3).map((cat) => (
              <span
                key={cat}
                className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
              >
                <Tag className="h-2.5 w-2.5 text-slate-400" />
                {tCategory(cat, language)}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Footer quick rules + Action */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
          {(ageMin !== null || ageMax !== null) && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200">
              {t.card.age}: {ageMin ?? 0}–{ageMax ?? t.common.any}
            </span>
          )}
          {gender !== "all" && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200 capitalize">
              {tGender(gender, language)}
            </span>
          )}
          {caste.length > 0 && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200">
              {caste.join(", ")}
            </span>
          )}
          {incomeMax !== null && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200">
              {t.card.income} ≤ ₹{incomeMax.toLocaleString("en-IN")}
            </span>
          )}
          {disability && (
            <span className="rounded bg-purple-50 px-1.5 py-0.5 border border-purple-200 text-purple-700">
              {t.card.pwd}
            </span>
          )}
          {bpl && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 border border-amber-200 text-amber-800">
              {t.card.bpl}
            </span>
          )}
        </div>

        <Link
          to={`/schemes/${scheme.slug}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          {t.card.viewDetails} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
