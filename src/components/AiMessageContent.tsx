import React from "react";

function renderInlineFormatting(line: string, keyPrefix: string): React.ReactNode[] {
  // Parse **bold** and `inline code` safely without HTML injection
  const tokens = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith("**") && token.endsWith("**") && token.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith("`") && token.endsWith("`") && token.length > 2) {
      return (
        <code
          key={`${keyPrefix}-c-${idx}`}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[12px] text-indigo-700"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{token}</React.Fragment>;
  });
}

export default function AiMessageContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);

  return (
    <div className="text-sm leading-relaxed text-slate-800 space-y-1.5 break-words">
      {lines.map((rawLine, index) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={`sp-${index}`} className="h-1" />;
        }

        // Markdown headings (###, ##, #)
        const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch) {
          return (
            <p
              key={`h-${index}`}
              className="font-bold text-slate-900 pt-1 text-[14px]"
            >
              {renderInlineFormatting(headingMatch[2], `h-${index}`)}
            </p>
          );
        }

        // Unordered bullet list (- or *)
        const bulletMatch = rawLine.match(/^(\s*)[-*•]\s+(.+)$/);
        if (bulletMatch) {
          const indent = bulletMatch[1].length >= 2 ? "pl-5" : "pl-2";
          return (
            <div key={`ul-${index}`} className={`flex items-start gap-2 ${indent}`}>
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
              <p className="flex-1">
                {renderInlineFormatting(bulletMatch[2], `ul-${index}`)}
              </p>
            </div>
          );
        }

        // Numbered list (1. ...)
        const numMatch = rawLine.match(/^(\s*)(\d+)\.\s+(.+)$/);
        if (numMatch) {
          const indent = numMatch[1].length >= 2 ? "pl-5" : "pl-1";
          return (
            <div key={`ol-${index}`} className={`flex items-start gap-2 ${indent}`}>
              <span className="font-bold text-indigo-600 tabular-nums shrink-0">
                {numMatch[2]}.
              </span>
              <p className="flex-1">
                {renderInlineFormatting(numMatch[3], `ol-${index}`)}
              </p>
            </div>
          );
        }

        return (
          <p key={`p-${index}`}>
            {renderInlineFormatting(rawLine, `p-${index}`)}
          </p>
        );
      })}
    </div>
  );
}
