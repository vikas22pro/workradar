"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo } from "react";
import { SituationCard } from "@/components/SituationCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { PageHeader, sourceLabel } from "@/components/ui";
import { bucketLabel } from "@/lib/priority";
import { buildSituations, hasBlocked, waitingOnYou } from "@/lib/situations";
import { useStore } from "@/lib/store";
import type { Bucket, Situation, Source } from "@/lib/types";

const views = [
  { id: "open", label: "Open" },
  { id: "snoozed", label: "Snoozed" },
  { id: "done", label: "Resolved" },
] as const;
type View = (typeof views)[number]["id"];

function FeedInner() {
  const { state, error, items, team, reload, now } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const view = (params.get("view") as View) || "open";
  const bucket = (params.get("bucket") as Bucket | null) ?? null;
  const source = (params.get("source") as Source | null) ?? null;
  const person = params.get("person");
  const only = params.get("only"); // "waiting" | "blocked"

  const set = (k: string, v: string | null) => {
    const p = new URLSearchParams(params.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    router.replace(`/feed${p.toString() ? `?${p}` : ""}`, { scroll: false });
  };

  const { situations, byId } = useMemo(() => buildSituations(items, now), [items, now]);
  const inView = (s: Situation, v: View) => s.status === v;
  const filtered = situations
    .filter((s) => inView(s, view))
    .filter((s) => !source || s.members.some((m) => m.source === source))
    .filter((s) => !person || s.members.some((m) => m.assignee === person || m.people.includes(person)))
    .filter((s) => (only === "waiting" ? waitingOnYou(s) : only === "blocked" ? hasBlocked(s) : true))
    .sort((a, b) =>
      view === "done"
        ? Math.max(...b.members.map((m) => +new Date(m.completedAt ?? 0))) - Math.max(...a.members.map((m) => +new Date(m.completedAt ?? 0)))
        : b.score - a.score
    );
  const counts: Record<Bucket, number> = { now: 0, today: 0, fyi: 0 };
  filtered.forEach((s) => counts[s.bucket]++);
  const shown = view === "open" && bucket ? filtered.filter((s) => s.bucket === bucket) : filtered;
  const personName = team.find((m) => m.id === person)?.name;
  const anyFilter = !!(bucket || source || person || only);

  const header = (
    <PageHeader
      title="All priorities"
      sub="Situations from Slack, Jira, GitHub and email, ranked by what needs you first. Items are grouped only when they reference each other."
    />
  );
  if (state === "loading") return (<>{header}<LoadingState rows={6} /></>);
  if (state === "error") return (<>{header}<ErrorState message={error} onRetry={reload} /></>);

  const groups: Bucket[] = view === "open" && !bucket ? ["now", "today", "fyi"] : [];
  const pill = (active: boolean) =>
    `rounded-full border px-3 py-1 text-[13px] ${active ? "border-ink bg-ink text-white" : "border-line bg-panel text-ink-soft hover:border-line-strong"}`;

  return (
    <>
      {header}
      <div className="mb-5 flex flex-wrap items-center gap-3 border-b border-line pb-4">
        <div role="tablist" aria-label="View" className="flex rounded-lg border border-line bg-panel p-0.5">
          {views.map((v) => (
            <button key={v.id} role="tab" aria-selected={view === v.id} onClick={() => set("view", v.id === "open" ? null : v.id)}
              className={`rounded-md px-3 py-1.5 text-[13px] font-medium ${view === v.id ? "bg-ink text-white" : "text-ink-soft hover:text-ink"}`}>
              {v.label} <span className="opacity-60">{situations.filter((s) => inView(s, v.id)).length}</span>
            </button>
          ))}
        </div>
        {view === "open" && (
          <div className="flex flex-wrap gap-1.5" aria-label="Filters">
            {([null, "now", "today", "fyi"] as const).map((b) => (
              <button key={b ?? "all"} onClick={() => set("bucket", b)} aria-pressed={bucket === b} className={pill(bucket === b)}>
                {b ? `${bucketLabel[b]} ${counts[b]}` : "All"}
              </button>
            ))}
            <button onClick={() => set("only", only === "waiting" ? null : "waiting")} aria-pressed={only === "waiting"} className={pill(only === "waiting")}>Waiting on you</button>
            <button onClick={() => set("only", only === "blocked" ? null : "blocked")} aria-pressed={only === "blocked"} className={pill(only === "blocked")}>Blocked</button>
          </div>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          <label className="sr-only" htmlFor="src">Source</label>
          <select id="src" value={source ?? ""} onChange={(e) => set("source", e.target.value || null)} className="btn pr-7">
            <option value="">All sources</option>
            {(Object.keys(sourceLabel) as Source[]).map((s) => <option key={s} value={s}>{sourceLabel[s]}</option>)}
          </select>
          <label className="sr-only" htmlFor="person">Person</label>
          <select id="person" value={person ?? ""} onChange={(e) => set("person", e.target.value || null)} className="btn pr-7">
            <option value="">Everyone</option>
            {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
      </div>

      {personName && (
        <p className="mb-4 text-[13px] text-ink-soft">Showing situations involving <span className="font-semibold text-ink">{personName}</span>. <button className="underline" onClick={() => set("person", null)}>Clear</button></p>
      )}

      {shown.length === 0 ? (
        view === "open" ? (
          <EmptyState title={anyFilter ? "Nothing matches these filters" : "You're all caught up"}
            body={anyFilter ? "Try a different source or person, or clear the filters." : "No open situations need you. New work will show up here as it arrives."}
            action={anyFilter ? <Link className="btn" href="/feed">Clear filters</Link> : <Link className="btn" href="/feed?view=done">See what got resolved</Link>} />
        ) : view === "snoozed" ? (
          <EmptyState title="Nothing snoozed" body="Snooze a situation to hide it until later. It comes back on its own." />
        ) : (
          <EmptyState title="Nothing resolved yet" body="Situations you or your team close will appear here." />
        )
      ) : groups.length ? (
        <div className="space-y-8">
          {groups.map((g) => {
            const list = shown.filter((s) => s.bucket === g);
            if (!list.length) return null;
            return (
              <section key={g} aria-labelledby={`g-${g}`}>
                <h2 id={`g-${g}`} className="section-title mb-3">{bucketLabel[g]} <span className="font-normal text-ink-faint">{list.length}</span></h2>
                <div className="space-y-2.5">{list.map((s) => <SituationCard key={s.id} s={s} all={byId} />)}</div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2.5">{shown.map((s) => <SituationCard key={s.id} s={s} all={byId} />)}</div>
      )}
    </>
  );
}

export default function FeedPage() {
  return (
    <Suspense fallback={<LoadingState rows={6} />}>
      <FeedInner />
    </Suspense>
  );
}
