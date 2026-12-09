import { type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "quiet" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-cobalt text-white hover:bg-[#1f3bb3] disabled:bg-ink-3",
  quiet: "bg-paper text-ink border border-line-2 hover:border-ink-3 disabled:text-ink-3",
  ghost: "text-ink-2 hover:text-ink hover:bg-black/5 disabled:text-ink-3",
  danger: "text-brick border border-brick/40 hover:bg-brick-soft",
};

export function Button({
  variant = "quiet",
  size = "md",
  busy,
  children,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: "sm" | "md"; busy?: boolean }) {
  const sz = size === "sm" ? "text-[13px] px-2.5 py-1" : "text-sm px-3.5 py-1.5";
  return (
    <button
      type="button"
      {...rest}
      disabled={rest.disabled || busy}
      className={`inline-flex items-center gap-1.5 rounded-md font-medium transition-colors disabled:cursor-not-allowed ${sz} ${VARIANTS[variant]} ${className}`}
    >
      {busy ? <span className="thinking">Thinking…</span> : children}
    </button>
  );
}

export function Tag({ tone = "plain", children, title }: { tone?: "plain" | "cobalt" | "amber" | "brick"; children: ReactNode; title?: string }) {
  const tones = {
    plain: "bg-ground text-ink-2",
    cobalt: "bg-cobalt-soft text-cobalt",
    amber: "bg-amber-soft text-amber",
    brick: "bg-brick-soft text-brick",
  };
  return (
    <span title={title} className={`inline-flex items-center rounded px-1.5 py-[1px] text-[12px] font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function TineMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={className}>
      <path d="M16 30V14M16 14L7 3M16 14l9-11M16 14V3" stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** The GitHub mark, for the link to the source. */
export function GitHubMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
    </svg>
  );
}

export function relativeTime(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function download(filename: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
