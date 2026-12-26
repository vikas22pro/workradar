"use client";

import Link from "next/link";

export function LoadingState({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="card flex items-center gap-4 p-4">
          <div className="skeleton h-8 w-8 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-3.5 w-2/3" />
            <div className="skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <div role="alert" className="card mx-auto max-w-lg border-now/30 p-8 text-center">
      <svg viewBox="0 0 64 64" className="mx-auto h-14 w-14" fill="none" aria-hidden>
        <circle cx="32" cy="32" r="26" stroke="#DCE1E8" strokeWidth="2" />
        <circle cx="32" cy="32" r="16" stroke="#DCE1E8" strokeWidth="2" />
        <path d="M32 32 52 18" stroke="#C8402F" strokeWidth="2.5" strokeLinecap="round" />
        <path d="m20 44 24-24" stroke="#C8402F" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
      <h2 className="mt-4 text-[18px] font-semibold">WorkRadar couldn&apos;t load your team&apos;s work</h2>
      <p className="mt-2 text-[14px] text-ink-soft">{message ?? "One of your connected tools didn't respond."}</p>
      <p className="mt-1 text-[13px] text-ink-faint">Your last actions are saved. Retry, or check the tool&apos;s status page if this keeps happening.</p>
      <div className="mt-5 flex justify-center gap-2">
        <button className="btn btn-primary" onClick={onRetry}>Retry</button>
        <Link className="btn" href="/">Back to Today</Link>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
  tone = "clear",
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
  tone?: "clear" | "search";
}) {
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      {tone === "clear" ? (
        <svg viewBox="0 0 64 64" className="mx-auto h-14 w-14" fill="none" aria-hidden>
          <circle cx="32" cy="32" r="26" stroke="#DCE1E8" strokeWidth="2" />
          <circle cx="32" cy="32" r="16" stroke="#DCE1E8" strokeWidth="2" />
          <circle cx="32" cy="32" r="4" fill="#127A72" />
          <path d="M32 32 50 14" stroke="#127A72" strokeWidth="2" strokeLinecap="round" opacity=".5" />
        </svg>
      ) : (
        <svg viewBox="0 0 64 64" className="mx-auto h-14 w-14" fill="none" aria-hidden>
          <circle cx="28" cy="28" r="15" stroke="#C3CAD5" strokeWidth="2.5" />
          <path d="m39 39 12 12" stroke="#C3CAD5" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}
      <h2 className="mt-4 text-[18px] font-semibold">{title}</h2>
      <p className="mt-2 text-[14px] text-ink-soft">{body}</p>
      {action && <div className="mt-5 flex justify-center gap-2">{action}</div>}
    </div>
  );
}
