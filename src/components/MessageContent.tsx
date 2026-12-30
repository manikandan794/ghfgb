import React from "react";

/**
 * Safe minimal inline markdown renderer (bold **text**, inline `code`, bullet lists, blockquotes).
 * Never uses dangerouslySetInnerHTML so untrusted email/document text cannot inject HTML or scripts.
 */
function renderInline(line: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let k = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      parts.push(
        <strong key={k++} className="font-semibold text-[#F5F3EE]">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      parts.push(
        <code
          key={k++}
          className="rounded bg-[#1E2024] px-1.5 py-0.5 font-mono text-[0.88em] text-[#FAD4D6]"
        >
          {token.slice(1, -1)}
        </code>,
      );
    }
    lastIndex = regex.lastIndex;
  }
  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex));
  }
  return parts;
}

export function MessageContent({ content }: { content: string }) {
  const lines = (content || "").split("\n");
  const blocks: React.ReactNode[] = [];
  let listBuf: string[] = [];
  let quoteBuf: string[] = [];
  let key = 0;

  const flushList = () => {
    if (!listBuf.length) return;
    blocks.push(
      <ul key={key++} className="my-2 list-disc space-y-1 pl-5 text-[#E8E5DE]">
        {listBuf.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>,
    );
    listBuf = [];
  };

  const flushQuote = () => {
    if (!quoteBuf.length) return;
    blocks.push(
      <blockquote
        key={key++}
        className="my-2 rounded-r-lg border-l-2 border-[#E50914]/70 bg-[#0A0B0D]/70 px-3 py-2 text-xs leading-relaxed text-[#D8D5CF]"
      >
        {quoteBuf.map((q, i) => (
          <div key={i}>{renderInline(q)}</div>
        ))}
      </blockquote>,
    );
    quoteBuf = [];
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed === "---") {
      flushList();
      flushQuote();
      blocks.push(<hr key={key++} className="my-3 border-[#F5F3EE]/12" />);
    } else if (trimmed.startsWith("- ") || trimmed.startsWith("• ")) {
      flushQuote();
      listBuf.push(trimmed.slice(2));
    } else if (trimmed.startsWith("> ")) {
      flushList();
      quoteBuf.push(trimmed.slice(2));
    } else if (!trimmed) {
      flushList();
      flushQuote();
    } else {
      flushList();
      flushQuote();
      blocks.push(
        <p key={key++} className="my-1.5 leading-relaxed text-[#EDEAE3]">
          {renderInline(raw)}
        </p>,
      );
    }
  }
  flushList();
  flushQuote();

  return <div className="space-y-0.5 text-sm">{blocks}</div>;
}
