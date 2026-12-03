import { Link } from "react-router-dom";
import { ExternalLink, Landmark } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export function Footer() {
  const { t } = useLanguage();
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 text-white">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600">
                <Landmark className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold">{t.footer.title}</span>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {t.footer.aboutPrefix}{" "}
              <a
                href="https://www.myscheme.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 underline underline-offset-2 hover:text-emerald-300"
              >
                myscheme.gov.in
              </a>{" "}
              {t.footer.aboutSuffix}
            </p>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">
              {t.footer.quickLinks}
            </h4>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link to="/schemes" className="hover:text-emerald-400">
                  {t.footer.browseAll}
                </Link>
              </li>
              <li>
                <Link to="/schemes?level=Central" className="hover:text-emerald-400">
                  {t.footer.centralSchemes}
                </Link>
              </li>
              <li>
                <Link to="/schemes?level=State%2F%20UT" className="hover:text-emerald-400">
                  {t.footer.stateSchemes}
                </Link>
              </li>
              <li>
                <Link to="/eligibility" className="hover:text-emerald-400">
                  {t.footer.eligibilityForm}
                </Link>
              </li>
              <li>
                <Link to="/benefitstack" className="hover:text-emerald-400">
                  {t.footer.benefitStack}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wider text-white">
              {t.footer.disclaimerTitle}
            </h4>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {t.footer.disclaimerBody}{" "}
              <a
                href="https://www.myscheme.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300"
              >
                myScheme.gov.in <ExternalLink className="h-3 w-3" />
              </a>
              .
            </p>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-800 pt-6 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>{t.footer.copyright}</span>
          <span>{t.footer.noLoginNote}</span>
        </div>
      </div>
    </footer>
  );
}
