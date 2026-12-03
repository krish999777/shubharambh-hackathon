import { useEffect, useState } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router-dom";
import { Bot, X } from "lucide-react";
import { ChatAssistant } from "./components/ChatAssistant";
import { Footer } from "./components/Footer";
import { Navbar } from "./components/Navbar";
import { AuthProvider } from "./context/AuthContext";
import { LanguageProvider, useLanguage } from "./context/LanguageContext";
import { AuthPage } from "./pages/AuthPage";
import { BenefitStackPage } from "./pages/BenefitStackPage";
import { ChatPage } from "./pages/ChatPage";
import { EligibilityPage } from "./pages/EligibilityPage";
import { HomePage } from "./pages/HomePage";
import { MyDocumentsPage } from "./pages/MyDocumentsPage";
import { SchemeDetailPage } from "./pages/SchemeDetailPage";
import { SchemesDirectoryPage } from "./pages/SchemesDirectoryPage";
import { CitizenProfileProvider } from "./state/CitizenProfileContext";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function FloatingChatLauncher() {
  const { pathname } = useLocation();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  if (pathname === "/chat") return null;

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-xl transition hover:bg-emerald-700 cursor-pointer"
        >
          <Bot className="h-5 w-5" />
          <span>{t.nav.floatingAskAi}</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-4 right-4 z-50 flex h-[600px] max-h-[82vh] w-[92vw] max-w-md flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-slate-900 px-4 py-2 text-xs text-white">
            <span>{t.nav.drawerHeader}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 hover:bg-slate-800 cursor-pointer"
              aria-label={t.nav.closeChat}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 min-h-0">
            <ChatAssistant compact onCloseDrawer={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}

function NotFoundPage() {
  const { t } = useLanguage();
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center">
      <h1 className="text-3xl font-extrabold text-slate-900">{t.nav.pageNotFoundTitle}</h1>
      <p className="mt-2 text-sm text-slate-600">{t.nav.pageNotFoundDesc}</p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white"
      >
        {t.nav.returnHome}
      </Link>
    </div>
  );
}

export function App() {
  return (
    <LanguageProvider>
      <BrowserRouter>
        <AuthProvider>
          <CitizenProfileProvider>
            <ScrollToTop />
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/schemes" element={<SchemesDirectoryPage />} />
                  <Route path="/schemes/:slug" element={<SchemeDetailPage />} />
                  <Route path="/eligibility" element={<EligibilityPage />} />
                  <Route path="/benefitstack" element={<BenefitStackPage />} />
                  <Route path="/my-documents" element={<MyDocumentsPage />} />
                  <Route path="/login" element={<AuthPage defaultMode="login" />} />
                  <Route path="/register" element={<AuthPage defaultMode="register" />} />
                  <Route path="/chat" element={<ChatPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </main>
              <Footer />
              <FloatingChatLauncher />
            </div>
          </CitizenProfileProvider>
        </AuthProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
