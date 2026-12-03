import type { ReactNode } from "react";

function renderInlineBold(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function RichTextBlock({ content }: { content: string }) {
  if (!content.trim()) {
    return <p className="text-sm text-slate-500">No information provided for this section.</p>;
  }

  const lines = content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-slate-700">
      {lines.map((line, index) => {
        // Bullet item (- or *)
        if (/^[-*•]\s+/.test(line)) {
          const clean = line.replace(/^[-*•]\s+/, "");
          return (
            <div key={index} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
              <span>{renderInlineBold(clean)}</span>
            </div>
          );
        }

        // Numbered item (1. or 2.)
        const numberedMatch = line.match(/^(\d+)[.)]\s+(.+)$/);
        if (numberedMatch) {
          return (
            <div key={index} className="flex items-start gap-2.5 pl-1">
              <span className="mt-0.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-emerald-100 px-1.5 text-xs font-semibold text-emerald-800">
                {numberedMatch[1]}
              </span>
              <span>{renderInlineBold(numberedMatch[2])}</span>
            </div>
          );
        }

        // Bracketed mode heading like [Online] or [Offline]
        if (/^\[[^\]]+\]$/.test(line)) {
          return (
            <div
              key={index}
              className="mt-3 inline-block rounded-md bg-slate-100 px-2.5 py-1 text-xs font-bold tracking-wide text-slate-800 uppercase"
            >
              {line.slice(1, -1)}
            </div>
          );
        }

        return <p key={index}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}
