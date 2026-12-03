import { FormEvent, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Bot,
  Cpu,
  ExternalLink,
  FileCheck2,
  Mic,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";
import { sendChatMessage } from "../api/client";
import { useLanguage } from "../context/LanguageContext";
import {
  tBenefit,
  tGender,
  tOccupation,
  tResidence,
  tState,
} from "../i18n/taxonomies";
import { useCitizenProfile } from "../state/CitizenProfileContext";
import { RichContent } from "./RichContent";
import {
  ChatProfileState,
  ChatTurnMessage,
  JevGroundingResult,
  JevQueryRouting,
  SchemeSummary,
  StructuredChatOutput,
} from "../types/scheme";

const CHAT_STORAGE_KEY = "myscheme_zero_login_chat_v1";
const ELIGIBILITY_STORAGE_KEY = "myscheme_eligibility_profile_v1";

interface ChatMessageItem extends ChatTurnMessage {
  isWelcome?: boolean;
  structuredOutput?: StructuredChatOutput;
  schemes?: Array<
    SchemeSummary & {
      matchReasons?: string[];
      benefitsPreview?: string;
      whyRecommended?: string;
    }
  >;
  jevRouting?: JevQueryRouting;
  jevGrounding?: JevGroundingResult;
  toolsUsed?: string[];
}

interface ChatAssistantProps {
  compact?: boolean;
  onCloseDrawer?: () => void;
}

export function ChatAssistant({ compact = false, onCloseDrawer }: ChatAssistantProps) {
  const navigate = useNavigate();
  const { language, t, speechLocale } = useLanguage();
  const { updateProfile: updateSharedProfile } = useCitizenProfile();
  const [messages, setMessages] = useState<ChatMessageItem[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { messages?: ChatMessageItem[] };
        if (parsed.messages && parsed.messages.length > 0) return parsed.messages;
      }
    } catch {
      // ignore storage failure
    }
    return [
      {
        role: "assistant",
        isWelcome: true,
        content: t.chat.welcome,
      },
    ];
  });

  const [profile, setProfile] = useState<ChatProfileState>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { profile?: ChatProfileState };
        if (parsed.profile) return parsed.profile;
      }
    } catch {
      // ignore
    }
    return {};
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMessages((prev) => {
      if (
        prev.length === 1 &&
        prev[0].role === "assistant" &&
        prev[0].isWelcome &&
        prev[0].content !== t.chat.welcome
      ) {
        return [{ ...prev[0], content: t.chat.welcome }];
      }
      return prev;
    });
  }, [t.chat.welcome]);

  useEffect(() => {
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify({ messages, profile }));
    } catch {
      // ignore
    }
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, profile]);

  const handleSend = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (!content || loading) return;

    setInput("");
    setError(null);

    const userMsg: ChatMessageItem = { role: "user", content };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const apiTurns: ChatTurnMessage[] = nextHistory.map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await sendChatMessage(apiTurns, profile, language);
      setProfile(res.updatedProfile);
      updateSharedProfile({
        age: res.updatedProfile.age,
        gender: res.updatedProfile.gender,
        state: res.updatedProfile.state,
        residence: res.updatedProfile.residence,
        caste: res.updatedProfile.caste,
        disability: res.updatedProfile.disability,
        bpl: res.updatedProfile.bpl,
        isStudent: res.updatedProfile.isStudent,
        occupation: res.updatedProfile.occupation,
        annualIncome: res.updatedProfile.annualIncome,
      });
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: res.structuredOutput?.summaryMessage || res.reply,
          structuredOutput: res.structuredOutput,
          schemes: res.recommendedSchemes,
          jevRouting: res.jevRouting,
          jevGrounding: res.jevGrounding,
          toolsUsed: res.toolsUsed,
        },
      ]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to reach assistant");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend();
  };

  const handleReset = () => {
    localStorage.removeItem(CHAT_STORAGE_KEY);
    setProfile({});
    setMessages([
      {
        role: "assistant",
        isWelcome: true,
        content: t.chat.clearedMsg,
      },
    ]);
    setError(null);
  };

  const openAllEligibleSchemes = (profileOverride?: ChatProfileState) => {
    const targetProfile = profileOverride ?? profile;
    try {
      const existing = localStorage.getItem(ELIGIBILITY_STORAGE_KEY);
      const base = existing ? (JSON.parse(existing) as Record<string, unknown>) : {};
      localStorage.setItem(
        ELIGIBILITY_STORAGE_KEY,
        JSON.stringify({
          ...base,
          ...targetProfile,
          includeCentral: true,
          onlyTailored: false,
          page: 1,
        })
      );
    } catch {
      // ignore
    }
    if (onCloseDrawer) onCloseDrawer();
    navigate("/eligibility?autoMatch=1");
  };

  const startVoiceInput = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onend: () => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) return;

    const rec = new Rec();
    rec.lang = speechLocale;
    setListening(true);
    rec.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      if (transcript) setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
  };

  const speechSupported =
    typeof window !== "undefined" &&
    ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  const profilePills: string[] = [];
  if (profile.age !== undefined) profilePills.push(`${t.card.age}: ${profile.age}`);
  if (profile.gender) profilePills.push(tGender(profile.gender, language));
  if (profile.state) profilePills.push(tState(profile.state, language));
  if (profile.caste) profilePills.push(profile.caste);
  if (profile.residence) profilePills.push(tResidence(profile.residence, language));
  if (profile.occupation) profilePills.push(tOccupation(profile.occupation, language));
  if (profile.isStudent) profilePills.push(tOccupation("Student", language));
  if (profile.disability) profilePills.push(t.card.pwd);
  if (profile.bpl) profilePills.push(t.card.bpl);
  if (profile.annualIncome !== undefined) {
    profilePills.push(`${t.card.income}: ₹${profile.annualIncome.toLocaleString("en-IN")}`);
  }

  return (
    <div className="flex h-full flex-col bg-slate-50">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <Bot className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {t.chat.assistantTitle}{" "}
              <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                {t.chat.structuredBadge}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500">{t.chat.assistantSubtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          title={t.chat.resetBtn}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t.chat.resetBtn}
        </button>
      </div>

      {/* Detected Profile Strip */}
      {profilePills.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200 bg-emerald-50/80 px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-emerald-900">{t.chat.detectedProfile}</span>
            {profilePills.map((pill) => (
              <span
                key={pill}
                className="rounded-md bg-white px-2 py-0.5 font-medium text-emerald-800 border border-emerald-200 capitalize"
              >
                {pill}
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => openAllEligibleSchemes()}
            className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            {t.chat.viewAllEligibleLink} <ArrowRight className="h-3 w-3" />
          </button>
        </div>
      )}

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`flex gap-2.5 ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "assistant" && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                <Sparkles className="h-3.5 w-3.5" />
              </div>
            )}

            <div
              className={`max-w-[90%] space-y-3 ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`rounded-2xl px-4 py-3 text-sm shadow-xs ${
                  msg.role === "user"
                    ? "bg-emerald-600 text-white"
                    : "border border-slate-200 bg-white text-slate-800"
                }`}
              >
                {msg.role === "user" ? (
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                ) : (
                  <RichContent text={msg.content} />
                )}
              </div>

              {/* Structured Action: Get ALL Eligible Schemes Button */}
              {msg.role === "assistant" &&
                msg.structuredOutput?.shouldShowAllEligibleButton &&
                msg.structuredOutput.totalEligibleCount > 0 && (
                  <button
                    type="button"
                    onClick={() => openAllEligibleSchemes()}
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:bg-emerald-700 transition cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    {t.chat.getAllPrefix}{" "}
                    {msg.structuredOutput.totalEligibleCount.toLocaleString()}{" "}
                    {t.chat.getAllSuffix}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}

              {/* Jev System One telemetry badges */}
              {msg.role === "assistant" && msg.jevRouting?.enabled && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 font-medium">
                    <Cpu className="h-3 w-3 text-indigo-600" />
                    {t.chat.jevIntent} {msg.jevRouting.intent}
                    {msg.jevRouting.latencyMs > 0 ? ` (${msg.jevRouting.latencyMs}ms)` : ""}
                  </span>
                  {msg.jevGrounding?.enabled && msg.jevGrounding.groundedProb !== null && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 border border-emerald-200/70">
                      <ShieldCheck className="h-3 w-3" />
                      {t.chat.grounded} {(msg.jevGrounding.groundedProb * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
              )}

              {/* Structured Recommended Schemes — Each with a dedicated View Details button */}
              {msg.schemes && msg.schemes.length > 0 && (
                <div
                  className={`grid gap-2.5 ${
                    compact ? "grid-cols-1" : "sm:grid-cols-2"
                  }`}
                >
                  {msg.schemes.map((sc) => (
                    <div
                      key={sc.slug}
                      className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs hover:border-emerald-300 transition"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                          <span className="rounded bg-indigo-50 px-2 py-0.5 text-indigo-700">
                            {tState(sc.state, language)}
                          </span>
                          <span className="text-slate-500">
                            {tBenefit(sc.benefitType, language)}
                          </span>
                        </div>
                        <h4 className="mt-1.5 text-sm font-bold text-slate-900 line-clamp-2">
                          {sc.name}
                        </h4>
                        {sc.whyRecommended && (
                          <p className="mt-1 text-xs text-slate-600 line-clamp-2">
                            {sc.whyRecommended}
                          </p>
                        )}
                        {sc.matchReasons && sc.matchReasons.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {sc.matchReasons.slice(0, 3).map((r) => (
                              <span
                                key={r}
                                className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800"
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        )}
                        {sc.documentComparison && sc.documentComparison.totalRequired > 0 && (
                          <p className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                            <FileCheck2 className="h-3 w-3 text-emerald-600" />
                            {t.common.inYourListCount
                              .replace("{have}", String(sc.documentComparison.haveCount))
                              .replace(
                                "{total}",
                                String(sc.documentComparison.totalRequired)
                              )}
                          </p>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                        <Link
                          to={`/schemes/${sc.slug}`}
                          onClick={onCloseDrawer}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-slate-800 transition"
                        >
                          {t.chat.viewDetails}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        {sc.applyUrl && (
                          <a
                            href={sc.applyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800"
                          >
                            {t.chat.apply} <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Quick Clarifying Question Chips */}
              {msg.role === "assistant" &&
                msg.structuredOutput?.clarifyingQuestions &&
                msg.structuredOutput.clarifyingQuestions.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {msg.structuredOutput.clarifyingQuestions.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setInput(q)}
                        className="rounded-lg border border-slate-200 bg-slate-100/80 px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 hover:bg-slate-200 cursor-pointer"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                )}
            </div>

            {msg.role === "user" && (
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200 text-slate-700">
                <User className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 pl-9">
            <span className="inline-block h-2 w-2 animate-ping rounded-full bg-emerald-500" />
            {t.chat.loadingText}
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div ref={endRef} />
      </div>

      {/* Starter Prompts */}
      {messages.length <= 1 && (
        <div className="border-t border-slate-200 bg-white px-4 py-2.5">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {t.chat.tryAsking}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {t.chat.starterPrompts.slice(0, compact ? 2 : 4).map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void handleSend(prompt)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 cursor-pointer line-clamp-1"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          aria-label={t.chat.inputPlaceholder}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t.chat.inputPlaceholder}
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none"
        />
        {speechSupported && (
          <button
            type="button"
            onClick={startVoiceInput}
            className={`rounded-xl border p-2.5 cursor-pointer ${
              listening
                ? "border-rose-300 bg-rose-50 text-rose-600 animate-pulse"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
            title={t.chat.voiceTitle}
          >
            <Mic className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
        >
          <Send className="h-4 w-4" />
          <span className="hidden sm:inline">{t.chat.sendBtn}</span>
        </button>
      </form>
    </div>
  );
}
