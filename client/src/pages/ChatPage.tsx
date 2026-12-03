import { Bot, Cpu, ShieldCheck } from "lucide-react";
import { ChatAssistant } from "../components/ChatAssistant";

export function ChatPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2">
            <Bot className="h-6 w-6 text-emerald-600" />
            AI Scheme Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Chat naturally without logging in or filling forms. Every recommendation is
            verified against our 4,693-scheme PostgreSQL database.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-700 border border-indigo-200">
            <Cpu className="h-3.5 w-3.5" />
            Jev System-1 Router
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-700 border border-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Gemini 4 Hydrogen RAG
          </span>
        </div>
      </div>

      <div className="h-[72vh] min-h-[540px] overflow-hidden rounded-3xl border border-slate-200 shadow-sm">
        <ChatAssistant />
      </div>
    </div>
  );
}
