import { FormEvent, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  LogIn,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { fetchDocumentCatalog } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { tCanonicalDoc, tDocCategory } from "../i18n/taxonomies";
import { CatalogDocumentItem, DocumentCatalogResponse } from "../types/scheme";

export function MyDocumentsPage() {
  const { user, userDocuments, loadingAuth, addDocument, removeDocument } = useAuth();
  const { language, t } = useLanguage();

  const [catalog, setCatalog] = useState<DocumentCatalogResponse | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [customDocInput, setCustomDocInput] = useState("");

  useEffect(() => {
    let cancelled = false;
    setLoadingCatalog(true);
    fetchDocumentCatalog({
      q: searchQuery.trim() || undefined,
      category: selectedCategory || undefined,
    })
      .then((data) => {
        if (!cancelled) setCatalog(data);
      })
      .catch((err) => console.error("Failed to fetch document catalog:", err))
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchQuery, selectedCategory]);

  if (loadingAuth) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-slate-600">
        {t.documents.loadingAccount}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <FileText className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-extrabold text-slate-900">
            {t.documents.gateTitle}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{t.documents.gateDesc}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              state={{ from: "/my-documents" }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700"
            >
              <LogIn className="h-4 w-4" />
              {t.documents.gateLoginBtn}
            </Link>
            <Link
              to="/eligibility"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              {t.documents.gateGuestBtn}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const ownedKeys = new Set(userDocuments.map((d) => d.docKey));

  const handleToggleCatalogDoc = async (item: CatalogDocumentItem) => {
    setBusyKey(item.docKey);
    try {
      if (ownedKeys.has(item.docKey)) {
        await removeDocument(item.docKey);
      } else {
        await addDocument({
          docKey: item.docKey,
          docLabel: item.label,
          isCustom: !item.isCanonical,
        });
      }
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddCustom = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = customDocInput.trim();
    if (!trimmed) return;
    const key = `custom:${trimmed.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || Date.now()}`;
    setBusyKey(key);
    try {
      await addDocument({ docKey: key, docLabel: trimmed, isCustom: true });
      setCustomDocInput("");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800 border border-emerald-200">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.documents.signedInAs} {user.email}
          </span>
          <h1 className="mt-2.5 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t.documents.pageTitle} ({userDocuments.length})
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.documents.pageSubtitle}</p>
        </div>

        <Link
          to="/eligibility"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 shrink-0"
        >
          {t.documents.checkEligibleBtn}
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left: User's Current Saved Document List */}
        <div className="lg:col-span-4 space-y-4">
          <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-extrabold text-slate-900">
                {t.documents.inYourListHeading} ({userDocuments.length})
              </h2>
            </div>

            {userDocuments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                {t.documents.emptyList}
              </p>
            ) : (
              <ul className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
                {userDocuments.map((doc) => {
                  const localized = tCanonicalDoc(doc.docKey, doc.docLabel, "", language);
                  return (
                    <li
                      key={doc.docKey}
                      className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-slate-900">
                        {doc.isCustom ? doc.docLabel : localized.label}
                      </span>
                      <button
                        type="button"
                        disabled={busyKey === doc.docKey}
                        onClick={() => void removeDocument(doc.docKey)}
                        className="rounded p-1 text-slate-500 hover:bg-white hover:text-rose-700 cursor-pointer"
                        aria-label={`Remove ${doc.docLabel}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Add Custom Document */}
            <form
              onSubmit={(e) => void handleAddCustom(e)}
              className="border-t border-slate-100 pt-4 space-y-2"
            >
              <label
                htmlFor="custom-doc-input"
                className="block text-xs font-bold uppercase tracking-wider text-slate-500"
              >
                {t.documents.addCustomLabel}
              </label>
              <div className="flex gap-2">
                <input
                  id="custom-doc-input"
                  type="text"
                  value={customDocInput}
                  onChange={(e) => setCustomDocInput(e.target.value)}
                  placeholder={t.documents.addCustomPlaceholder}
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  disabled={!customDocInput.trim()}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.documents.addBtn}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right: Searchable Catalog of All Scheme Documents */}
        <div className="lg:col-span-8 space-y-6">
          {/* Search + Category Filter */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                aria-label={t.documents.searchCatalogPlaceholder}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.documents.searchCatalogPlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedCategory("")}
                className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                  selectedCategory === ""
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.documents.allCategories}
              </button>
              {(catalog?.categories ?? []).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() =>
                    setSelectedCategory((prev) => (prev === cat ? "" : cat))
                  }
                  className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer ${
                    selectedCategory === cat
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {tDocCategory(cat, language)}
                </button>
              ))}
            </div>
          </div>

          {/* Standard Document Groups */}
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {t.documents.commonHeading}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{t.documents.commonSub}</p>

            {loadingCatalog ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"
                  />
                ))}
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {(catalog?.canonical ?? []).map((item) => {
                  const owned = ownedKeys.has(item.docKey);
                  const localized = tCanonicalDoc(
                    item.docKey,
                    item.label,
                    item.description,
                    language
                  );
                  return (
                    <div
                      key={item.docKey}
                      className={`flex items-start justify-between gap-3 rounded-xl border p-4 transition ${
                        owned
                          ? "border-emerald-400 bg-emerald-50/70"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {tDocCategory(item.category, language)}
                        </span>
                        <h3 className="text-sm font-bold text-slate-900">
                          {localized.label}
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {localized.description}
                        </p>
                        <p className="mt-1.5 text-[11px] font-semibold text-emerald-700">
                          {t.documents.usedInPrefix ? `${t.documents.usedInPrefix} ` : ""}
                          {item.schemesCount.toLocaleString()} {t.documents.usedInSuffix}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyKey === item.docKey}
                        onClick={() => void handleToggleCatalogDoc(item)}
                        className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                          owned
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                        }`}
                      >
                        {owned ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            {t.documents.addedBtn}
                          </>
                        ) : (
                          <>
                            <Plus className="h-3.5 w-3.5" />
                            {t.documents.addBtn}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Real Live Scheme Documents from 4,693 Schemes */}
          {catalog && catalog.schemeDocuments.length > 0 && (
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                {searchQuery.trim()
                  ? `${t.documents.liveMatchingPrefix}${searchQuery.trim()}"`
                  : t.documents.liveDefaultHeading}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{t.documents.liveSub}</p>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {catalog.schemeDocuments.map((item) => {
                  const owned = ownedKeys.has(item.docKey);
                  return (
                    <div
                      key={item.docKey}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                        owned
                          ? "border-emerald-400 bg-emerald-50/60"
                          : "border-slate-200 bg-white"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate" title={item.label}>
                          {item.label}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.schemesCount} {t.documents.schemesCountSuffix}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyKey === item.docKey}
                        onClick={() => void handleToggleCatalogDoc(item)}
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer ${
                          owned
                            ? "bg-emerald-600 text-white"
                            : "border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                        }`}
                      >
                        {owned ? `✓ ${t.documents.addedBtn}` : `+ ${t.documents.addBtn}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
