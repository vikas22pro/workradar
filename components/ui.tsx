"use client";

import Link from "next/link";
import { bucketLabel } from "@/lib/priority";
import type { Bucket, Member, Reason, Source } from "@/lib/types";

export const sourceLabel: Record<Source, string> = { slack: "Slack", jira: "Jira", github: "GitHub", email: "Email" };

/** Generic glyphs (not vendor logos) so sources are recognisable at a glance. */
export function SourceIcon({ source, className = "h-4 w-4" }: { source: Source; className?: string }) {
  const common = { className, viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (source) {
    case "slack":
      return (<svg {...common}><path d="M6 2.5 4.8 13.5M11.2 2.5 10 13.5M2.5 6h11M2 10.2h11" /></svg>);
    case "jira":
      return (<svg {...common}><path d="M2.5 4.5h11v2a1.5 1.5 0 0 0 0 3v2h-11v-2a1.5 1.5 0 0 0 0-3z" /><path d="M9.5 4.5v7" strokeDasharray="1.4 1.6" /></svg>);
    case "github":
      return (<svg {...common}><circle cx="4.5" cy="3.5" r="1.5" /><circle cx="4.5" cy="12.5" r="1.5" /><circle cx="11.5" cy="5.5" r="1.5" /><path d="M4.5 5v6M11.5 7c0 2.5-2 3-7 4" /></svg>);
    case "email":
      return (<svg {...common}><rect x="2" y="3.5" width="12" height="9" rx="1.5" /><path d="m2.5 4.5 5.5 4.5 5.5-4.5" /></svg>);
  }
}

export function SourceTag({ source, refText }: { source: Source; refText?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-faint">
      <SourceIcon source={source} className="h-3.5 w-3.5" />
      <span>{sourceLabel[source]}</span>
      {refText && <span className="truncate text-ink-faint/90">{refText}</span>}
    </span>
  );
}

export function Avatar({ member, size = 26, ring }: { member?: Member | null; size?: number; ring?: string }) {
  if (!member)
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line-strong text-[10px] text-ink-faint"
        style={{ width: size, height: size }}
        title="Unassigned"
      >
        ?
      </span>
    );
  const initials = member.name.split(" ").map((p) => p[0]).join("").slice(0, 2);
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white"
      style={{ width: size, height: size, background: member.color, fontSize: size * 0.4, boxShadow: ring ? `0 0 0 2px #fff, 0 0 0 4px ${ring}` : undefined }}
      title={member.name}
    >
      {initials}
    </span>
  );
}

const bucketStyle: Record<Bucket, string> = {
  now: "bg-now-tint text-now",
  today: "bg-today-tint text-today",
  fyi: "bg-fyi-tint text-fyi",
};
export const bucketDot: Record<Bucket, string> = { now: "#C8402F", today: "#D9930D", fyi: "#127A72" };

export function BucketPill({ bucket, score }: { bucket: Bucket; score?: number }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-semibold ${bucketStyle[bucket]}`}>
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: bucketDot[bucket] }} />
      {bucketLabel[bucket]}
      {!!score && <span className="font-medium opacity-70">{score}</span>}
    </span>
  );
}

export function ReasonChips({ reasons, max = 3 }: { reasons: Reason[]; max?: number }) {
  return (
    <span className="flex flex-wrap gap-1">
      {reasons.slice(0, max).map((r) => (
        <span key={r.label} className="rounded border border-line px-1.5 py-[1px] text-[11.5px] text-ink-soft">
          {r.label}
        </span>
      ))}
    </span>
  );
}

export function timeAgo(iso: string, now = Date.now()) {
  const m = Math.round((now - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
}

export function dueLabel(iso: string, now = Date.now()) {
  const d = new Date(iso);
  const mins = Math.round((d.getTime() - now) / 60000);
  if (mins < 0) return "Overdue";
  const sameDay = d.toDateString() === new Date(now).toDateString();
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay) return `Due ${time}`;
  if (mins < 48 * 60) return `Due tomorrow ${time}`;
  return `Due ${d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" })}`;
}

export function PageHeader({ title, sub, right }: { title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-[26px] font-bold leading-tight tracking-[-0.02em]">{title}</h1>
        {sub && <p className="mt-1 text-[14px] text-ink-soft">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

export function ItemLink({ id, children, className = "" }: { id: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={`/items/${id}`} className={`hover:underline decoration-line-strong underline-offset-2 ${className}`}>
      {children}
    </Link>
  );
}
