import { Link } from "react-router-dom";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileCheck2,
  Globe,
  MapPin,
  Tag,
} from "lucide-react";
import { SchemeDocumentReadiness, SchemeSummary } from "../types/scheme";

interface SchemeCardProps {
  scheme: SchemeSummary;
  matchReasons?: string[];
  eligibilityPreview?: string;
  documentReadiness?: SchemeDocumentReadiness;
}

export function SchemeCard({
  scheme,
  matchReasons,
  eligibilityPreview,
  documentReadiness,
}: SchemeCardProps) {
  const org = scheme.ministry || scheme.department;
  const { ageMin, ageMax, gender, caste, incomeMax, disability, bpl } =
    scheme.eligibilitySummary;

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
            {scheme.state}
          </span>

          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700">
            {scheme.applicationMode}
          </span>

          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700">
            {scheme.benefitType}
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
          {scheme.description ||
            eligibilityPreview ||
            "View scheme details for full benefits and criteria."}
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

        {/* DigiLocker Document Readiness Badge */}
        {documentReadiness && documentReadiness.totalChecked > 0 && (
          <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-2 text-xs">
            <div className="flex items-center justify-between font-semibold text-sky-900">
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-sky-700" />
                DigiLocker Document Readiness
              </span>
              <span>
                {documentReadiness.readyCount}/{documentReadiness.totalChecked} Ready
              </span>
            </div>
            {documentReadiness.missingDocs.length > 0 && (
              <p className="mt-1 text-[11px] text-slate-600 line-clamp-1">
                Missing: {documentReadiness.missingDocs.slice(0, 2).join(", ")}
                {documentReadiness.missingDocs.length > 2 ? "…" : ""}
              </p>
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
                {cat}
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
              Age: {ageMin ?? 0}–{ageMax ?? "Any"}
            </span>
          )}
          {gender !== "all" && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200 capitalize">
              {gender}
            </span>
          )}
          {caste.length > 0 && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200">
              {caste.join(", ")}
            </span>
          )}
          {incomeMax !== null && (
            <span className="rounded bg-slate-50 px-1.5 py-0.5 border border-slate-200">
              Income ≤ ₹{incomeMax.toLocaleString("en-IN")}
            </span>
          )}
          {disability && (
            <span className="rounded bg-purple-50 px-1.5 py-0.5 border border-purple-200 text-purple-700">
              PwD
            </span>
          )}
          {bpl && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 border border-amber-200 text-amber-800">
              BPL
            </span>
          )}
        </div>

        <Link
          to={`/schemes/${scheme.slug}`}
          className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
        >
          View Details <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
        </Link>
      </div>
    </article>
  );
}
