import { ChangeEvent, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Lock,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  fetchDigiLockerStatus,
  simulateDigiLocker,
  startOfficialDigiLockerOAuth,
  uploadDigiLockerDocuments,
} from "../api/client";
import {
  DigiLockerExtractionResult,
  DigiLockerStatusResponse,
} from "../types/scheme";

const ELIGIBILITY_STORAGE_KEY = "myscheme_eligibility_profile_v1";
const DIGILOCKER_META_KEY = "myscheme_digilocker_sync_v1";

type TabMode = "upload" | "simulator" | "official";

export function DigiLockerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<TabMode>("upload");
  const [status, setStatus] = useState<DigiLockerStatusResponse | null>(null);

  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [selectedPersona, setSelectedPersona] = useState("student_sc_mh");
  const [simStep, setSimStep] = useState<"login" | "otp" | "consent">("login");
  const [simOtp, setSimOtp] = useState("123456");

  const [extraction, setExtraction] = useState<DigiLockerExtractionResult | null>(
    null
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchDigiLockerStatus()
      .then((s) => {
        setStatus(s);
        if (s.simulatorPersonas.length > 0) {
          setSelectedPersona(s.simulatorPersonas[0].id);
        }
      })
      .catch((err) => console.error("Failed to fetch DigiLocker status:", err));

    const errParam = searchParams.get("error");
    const resParam = searchParams.get("result");
    if (errParam) {
      setError(errParam);
      setTab("official");
    } else if (resParam) {
      try {
        const decoded = JSON.parse(atob(resParam.replace(/-/g, "+").replace(/_/g, "/"))) as DigiLockerExtractionResult;
        setExtraction(decoded);
      } catch {
        setError("Failed to decode DigiLocker callback payload.");
      }
    }
  }, [searchParams]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 5);
    setSelectedFiles(files);
    setError(null);
  };

  const handleUploadExtract = async () => {
    if (selectedFiles.length === 0) {
      setError("Please select at least one PDF or XML document first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await uploadDigiLockerDocuments(selectedFiles);
      setExtraction(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to parse documents");
    } finally {
      setLoading(false);
    }
  };

  const handleSimulatorConsent = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await simulateDigiLocker(selectedPersona);
      setExtraction(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Simulator failed");
    } finally {
      setLoading(false);
    }
  };

  const handleOfficialOAuth = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await startOfficialDigiLockerOAuth();
      if (res.configured && res.authorizeRedirectUrl) {
        window.location.href = res.authorizeRedirectUrl;
        return;
      }
      setError(
        res.error ||
          "Official DigiLocker OAuth requires registered entity partner credentials on API Setu."
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to initiate OAuth");
    } finally {
      setLoading(false);
    }
  };

  const applyToEligibilityForm = () => {
    if (!extraction) return;
    try {
      const existingRaw = localStorage.getItem(ELIGIBILITY_STORAGE_KEY);
      const existing = existingRaw
        ? (JSON.parse(existingRaw) as Record<string, unknown>)
        : {};
      localStorage.setItem(
        ELIGIBILITY_STORAGE_KEY,
        JSON.stringify({
          ...existing,
          ...extraction.extractedProfile,
          includeCentral: true,
          verifiedDocTypes: extraction.verifiedDocTypes,
          page: 1,
        })
      );
      localStorage.setItem(
        DIGILOCKER_META_KEY,
        JSON.stringify({
          verifiedDocTypes: extraction.verifiedDocTypes,
          warnings: extraction.warnings,
          missingSuggestedFields: extraction.missingSuggestedFields,
          fieldSources: extraction.fieldSources,
        })
      );
    } catch {
      // ignore storage error
    }
    navigate("/eligibility");
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 text-center max-w-2xl mx-auto">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800 border border-sky-200">
          <Lock className="h-3.5 w-3.5" />
          Ephemeral Privacy-First Parsing — Zero Raw PII Stored
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          DigiLocker Auto-Fill &amp; Document Readiness
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Fetch or upload your DigiLocker documents (`e-Aadhaar XML`, Caste, Income,
          Domicile, UDID, Ration Card, Marksheet) to auto-fill your profile and verify
          per-scheme document readiness.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="mb-6 flex flex-wrap justify-center gap-2">
        {[
          {
            id: "upload" as const,
            label: "1. Upload Real DigiLocker PDF / XML",
          },
          {
            id: "simulator" as const,
            label: "2. Interactive DigiLocker OAuth Simulator",
          },
          {
            id: "official" as const,
            label: "3. Official MeriPehchaan OAuth 2.0",
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              setError(null);
            }}
            className={`rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold border transition cursor-pointer ${
              tab === item.id
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Active Mode Panel */}
      <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
        {tab === "upload" && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Upload Downloaded DigiLocker Documents (Works Live Now)
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Select up to 5 `.pdf` or `.xml` files downloaded from your DigiLocker
                account. Files are parsed strictly in memory to extract eligibility fields
                and immediately discarded.
              </p>
            </div>

            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center hover:border-emerald-400 hover:bg-emerald-50/30 cursor-pointer transition">
              <Upload className="h-8 w-8 text-emerald-600" />
              <span className="mt-3 text-sm font-semibold text-slate-800">
                Click to select PDF or XML files from your device
              </span>
              <span className="mt-1 text-xs text-slate-500">
                Supports e-Aadhaar XML, Caste Certificate, Income Certificate, Domicile,
                UDID, Ration Card, Marksheets (max 8 MB each)
              </span>
              <input
                type="file"
                multiple
                accept=".pdf,.xml,.txt"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            {selectedFiles.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Selected Files ({selectedFiles.length})
                </p>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {selectedFiles.map((f) => (
                    <li key={f.name} className="flex items-center gap-2">
                      <FileText className="h-4 w-4 text-emerald-600" />
                      <span>{f.name}</span>
                      <span className="text-xs text-slate-400">
                        ({Math.round(f.size / 1024)} KB)
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="button"
              disabled={loading || selectedFiles.length === 0}
              onClick={() => void handleUploadExtract()}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {loading ? "Extracting Fields..." : "Extract Profile & Check Readiness"}
            </button>
          </div>
        )}

        {tab === "simulator" && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Interactive MeriPehchaan / DigiLocker OAuth Simulator
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Experience the complete consent-based DigiLocker OAuth 2.0 + PKCE flow
                with realistic Indian citizen document sets.
              </p>
            </div>

            {simStep === "login" && (
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Step 1: Choose Citizen Profile to Sign In
                </p>
                <div className="grid gap-3 md:grid-cols-3">
                  {(status?.simulatorPersonas ?? []).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPersona(p.id)}
                      className={`rounded-2xl border p-4 text-left transition cursor-pointer ${
                        selectedPersona === p.id
                          ? "border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-500/20"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <p className="text-sm font-bold text-slate-900">{p.title}</p>
                      <p className="mt-1 text-xs text-slate-600">{p.subtitle}</p>
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setSimStep("otp")}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  Continue to MeriPehchaan OTP
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}

            {simStep === "otp" && (
              <div className="max-w-md space-y-4 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5">
                <p className="text-sm font-bold text-slate-900">
                  Step 2: Simulated Aadhaar / Mobile OTP
                </p>
                <input
                  type="text"
                  aria-label="One-time password"
                  value={simOtp}
                  onChange={(e) => setSimOtp(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-mono"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSimStep("login")}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimStep("consent")}
                    className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Verify Demo OTP
                  </button>
                </div>
              </div>
            )}

            {simStep === "consent" && (
              <div className="max-w-lg space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5">
                <p className="text-sm font-bold text-slate-900">
                  Step 3: DigiLocker Document Consent Screen
                </p>
                <p className="text-xs text-slate-600">
                  Allow <strong>myScheme Directory</strong> to transiently read your
                  issued e-Aadhaar XML, Caste/Income/Domicile certificates, and academic
                  records via `files/issued`.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setSimStep("login")}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    Deny
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleSimulatorConsent()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {loading ? "Fetching Docs..." : "Allow & Extract Documents"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {tab === "official" && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
              <div>
                <p className="font-bold">Official DigiLocker OAuth Status</p>
                <p className="mt-1 text-xs leading-relaxed">
                  {status?.officialStatusNote ??
                    "Checking official OAuth configuration..."}
                </p>
                <p className="mt-2 text-xs text-amber-800">
                  Endpoint: <code className="font-mono">{status?.authorizeUrl}</code>
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={loading}
              onClick={() => void handleOfficialOAuth()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white hover:bg-slate-800 cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" />
              {status?.officialConfigured
                ? "Connect with Official DigiLocker (PKCE)"
                : "Test Official DigiLocker Endpoint"}
            </button>
          </div>
        )}

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800">
            {error}
          </div>
        )}
      </div>

      {/* Extraction Review Card */}
      {extraction && (
        <div className="mt-8 rounded-3xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Extracted Citizen Profile &amp; Verified Documents
              </h2>
              <p className="text-sm text-slate-600">
                Review extracted fields below, then apply directly to our Eligibility Form.
              </p>
            </div>
            <button
              type="button"
              onClick={applyToEligibilityForm}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 cursor-pointer"
            >
              Auto-Fill Form &amp; Check Schemes
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {extraction.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1">
              {extraction.warnings.map((w) => (
                <p key={w} className="text-xs font-medium text-amber-900 flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                  {w}
                </p>
              ))}
            </div>
          )}

          {/* Extracted Attributes Grid */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Auto-Filled Attributes
            </h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {Object.entries(extraction.extractedProfile).map(([key, val]) => {
                if (val === undefined) return null;
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3"
                  >
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      {key}
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-slate-900 capitalize">
                      {key === "annualIncome"
                        ? `₹${Number(val).toLocaleString("en-IN")}`
                        : String(val)}
                    </p>
                    {extraction.fieldSources[key] && (
                      <p className="mt-1 text-[10px] text-emerald-700 font-medium">
                        From {extraction.fieldSources[key]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Parsed Documents */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Documents Verified for Readiness Matching ({extraction.documents.length})
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {extraction.documents.map((doc) => (
                <div
                  key={`${doc.fileName}-${doc.label}`}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{doc.label}</span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      {doc.docType}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-600">
                    {doc.extractedFields.length > 0
                      ? doc.extractedFields.join(" · ")
                      : "Verified document presence"}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Missing Fields Notice */}
          {extraction.missingSuggestedFields.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
              <strong className="text-slate-800">Fields still needed in form:</strong>{" "}
              {extraction.missingSuggestedFields.join(", ")} (since DigiLocker does not
              track current employment status).
            </div>
          )}
        </div>
      )}
    </div>
  );
}
