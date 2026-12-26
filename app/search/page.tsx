"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ItemRow } from "@/components/ItemRow";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { PageHeader, sourceLabel } from "@/components/ui";
import { scoreItem } from "@/lib/priority";
import { buildSituations } from "@/lib/situations";
import { short } from "@/components/SituationCard";
import { useStore } from "@/lib/store";
import type { Source } from "@/lib/types";

const suggestions = ["3DS", "blocked", "PAY-1182", "Diego", "release", "Northwind"];

function SearchInner() {
  const { state, error, items, team, reload, now } = useStore();
  const params = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [source, setSource] = useState<Source | "">("");
  const [status, setStatus] = useState<"all" | "open" | "done">("all");
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    const t = setTimeout(() => router.replace(q ? `/search?q=${encodeURIComponent(q)}` : "/search", { scroll: false }), 250);
    return () => clearTimeout(t);
  }, [q, router]);

  const built = useMemo(() => buildSituations(items, now), [items, now]);
  const tagFor = (id: string) => {
    const s = built.byId.get(built.situationOf.get(id) ?? "");
    if (!s) return undefined;
    if (s.members.length > 1) return `Part of: ${short(s.anchor.title)}`;
    if (s.possiblyRelated.length) return `Possibly related to: ${short(built.byId.get(s.possiblyRelated[0])?.anchor.title ?? "")}`;
    return undefined;
  };

  const results = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const nm = (id: string | null) => team.find((m) => m.id === id)?.name ?? id ?? "";
    return items
      .filter((i) => (!source || i.source === source) && (status === "all" || i.status === status))
      .filter((i) => {
        const hay = [
          i.title, i.summary, i.ref, nm(i.author), nm(i.assignee), i.signals.blockedBy ?? "",
          i.signals.blocked ? "blocked" : "", i.people.map(nm).join(" "), i.thread.map((t) => t.text).join(" "), sourceLabel[i.source],
        ].join(" ").toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .map((i) => scoreItem(i, now))
      .sort((a, b) => (a.status === b.status ? b.score - a.score : a.status === "open" ? -1 : 1));
  }, [q, source, status, items, team, now]);

  return (
    <>
      <PageHeader title="Search" sub="Find any message, ticket, PR or email across your team's tools. Results show the situation each item belongs to." />

      <div className="card mb-5 p-2">
        <div className="flex items-center gap-2 px-2">
          <svg viewBox="0 0 16 16" className="h-4 w-4 shrink-0 text-ink-faint" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
          <label htmlFor="q" className="sr-only">Search work items</label>
          <input id="q" ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by keyword, person, ticket or PR number"
            className="h-11 w-full bg-transparent text-[16px] placeholder:text-ink-faint focus:outline-none" onKeyDown={(e) => e.key === "Escape" && setQ("")} />
          {q && <button className="text-[13px] text-ink-faint hover:text-ink" onClick={() => setQ("")}>Clear</button>}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line px-2 pt-2">
          <select aria-label="Source" value={source} onChange={(e) => setSource(e.target.value as Source | "")} className="btn">
            <option value="">All sources</option>
            {(Object.keys(sourceLabel) as Source[]).map((s) => <option key={s} value={s}>{sourceLabel[s]}</option>)}
          </select>
          <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="btn">
            <option value="all">Open and done</option>
            <option value="open">Open only</option>
            <option value="done">Done only</option>
          </select>
        </div>
      </div>

      {state === "loading" ? (
        <LoadingState rows={4} />
      ) : state === "error" ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !q.trim() ? (
        <div className="text-[14px] text-ink-soft">
          <p className="mb-3">Try searching for</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => <button key={s} className="btn" onClick={() => setQ(s)}>{s}</button>)}
          </div>
          <p className="mt-6 text-[13px] text-ink-faint">Press <kbd className="rounded border border-line bg-panel px-1.5">/</kbd> anywhere to jump here.</p>
        </div>
      ) : results.length === 0 ? (
        <EmptyState tone="search" title={`No results for "${q}"`} body="Check the spelling, try a person's first name or a ticket number, or widen the filters."
          action={<button className="btn" onClick={() => { setSource(""); setStatus("all"); }}>Reset filters</button>} />
      ) : (
        <>
          <p className="mb-3 text-[13px] text-ink-faint" aria-live="polite">{results.length} result{results.length === 1 ? "" : "s"}</p>
          <div className="space-y-2.5">{results.map((r) => <ItemRow key={r.id} item={r} tag={tagFor(r.id)} />)}</div>
        </>
      )}
    </>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<LoadingState rows={4} />}>
      <SearchInner />
    </Suspense>
  );
}
