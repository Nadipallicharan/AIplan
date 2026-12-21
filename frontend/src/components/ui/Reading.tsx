import { useRef, useState } from "react";
import Markdown from "react-markdown";
import highlight from "rehype-highlight";
import remarkMath from "remark-math";
import gfm from "remark-gfm";
import katex from "rehype-katex";
import "katex/dist/katex.min.css";
import "highlight.js/styles/github-dark.css";
import { Check, Copy } from "lucide-react";
import type { ComponentPropsWithoutRef } from "react";
export function CopyButton({ text }: { text: () => string }) {
  const [state, set] = useState("Copy");
  return (
    <button
      type="button"
      className="quiet copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text());
          set("Copied");
        } catch {
          set("Copy unavailable");
        }
        setTimeout(() => set("Copy"), 1800);
      }}
    >
      {state === "Copied" ? <Check size={14} /> : <Copy size={14} />}
      {state}
    </button>
  );
}
function Code({ children }: ComponentPropsWithoutRef<"pre">) {
  const el = useRef<HTMLPreElement>(null);
  return (
    <div className="code">
      <CopyButton text={() => el.current?.textContent || ""} />
      <pre ref={el}>{children}</pre>
    </div>
  );
}
export function Reading({ text }: { text: string }) {
  return (
    <div className="reading">
      <Markdown
        disallowedElements={["img"]}
        components={{
          pre: Code,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
        remarkPlugins={[gfm, remarkMath]}
        rehypePlugins={[katex, highlight]}
      >
        {text}
      </Markdown>
    </div>
  );
}
