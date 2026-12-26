"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Digest } from "@/components/Digest";
import { SituationCard } from "@/components/SituationCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Avatar, ItemLink, PageHeader, SourceIcon, timeAgo } from "@/components/ui";
import { manager } from "@/lib/mockData";
import { doneToday } from "@/lib/priority";
import { buildSituations, hasBlocked, rankSituations, waitingOnYou } from "@/lib/situations";
import { useStore } from "@/lib/store";

function greeting(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

type Filter = "all" | "waiting" | "blocked";
const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export default function Today() {
  const { state, error, items, team, reload, now } = useStore();
  const [filter, setFilter] = useState<Filter>("all");
  const { situations, byId } = useMemo(() => buildSituations(items, now), [items, now]);
  const ranked = useMemo(() => rankSituations(situations), [situations]);
  const done = useMemo(() => doneToday(items, now), [items, now]);
  const blockedItems = ranked.flatMap((s) => s.members.filter((m) => m.status === "open" && m.signals.blocked));

  const filtered = ranked.filter((s) => (filter === "waiting" ? waitingOnYou(s) : filter === "blocked" ? hasBlocked(s) : true));
  const actNow = filtered.filter((s) => s.bucket === "now");
  const shown = filter === "all" ? actNow : filtered;
  const rest = ranked.length - actNow.length;

  const header = (
    <PageHeader
      title={`${greeting(new Date(now))}, ${manager.name.split(" ")[0]}`}
      sub={`${new Date(now).toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}. ${
        ranked.length ? `${ranked.filter((s) => s.bucket === "now").length} situations need you; here is where you can make a difference.` : "Checkout Platform team."
      }`}
    />
  );

  if (state === "loading") return (<>{header}<div className="card skeleton mb-6 h-[130px]" /><LoadingState rows={4} /></>);
  if (state === "error") return (<>{header}<ErrorState message={error} onRetry={reload} /></>);
  if (ranked.length === 0)
    return (
      <>
        {header}
        <EmptyState
          title="All clear"
          body="Nothing needs your attention right now. WorkRadar checks Slack, Jira, GitHub and email every few minutes and will surface anything new here."
          action={<><Link className="btn" href="/search">Search past work</Link><a className="btn" href="/">Reload demo data</a></>}
        />
      </>
    );

  return (
    <>
      {header}
      <Digest />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-labelledby="pri-title">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="pri-title" className="text-[18px] font-bold tracking-[-0.01em]">Your priorities</h2>
            <div className="flex gap-1.5" role="group" aria-label="Filter priorities">
              {([["all", `All ${ranked.length}`], ["waiting", `Waiting on you ${ranked.filter(waitingOnYou).length}`], ["blocked", `Blocked ${ranked.filter(hasBlocked).length}`]] as const).map(([k, label]) => (
                <button key={k} aria-pressed={filter === k} onClick={() => setFilter(k)}
                  className={`rounded-full border px-3 py-1 text-[13px] ${filter === k ? "border-ink bg-ink text-white" : "border-line bg-panel text-ink-soft hover:border-line-strong"}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {filter === "all" && <h3 className="mb-2 mt-4 text-[14px] font-semibold text-now">Act now <span className="font-normal text-ink-faint">{actNow.length} situations</span></h3>}
          <div className="space-y-2.5">
            {shown.map((s) => <SituationCard key={s.id} s={s} all={byId} />)}
            {shown.length === 0 && <p className="text-[14px] text-ink-faint">Nothing here right now.</p>}
          </div>
          {filter === "all" && rest > 0 && (
            <p className="mt-3 text-[13px]"><Link href="/feed" className="text-ink-soft hover:text-ink hover:underline">Show {rest} more in Today and FYI</Link></p>
          )}
        </section>

        <div className="space-y-5">
          <section className="card p-5" aria-labelledby="blocked-title">
            <h2 id="blocked-title" className="section-title mb-3">Who&apos;s blocked</h2>
            {blockedItems.length === 0 ? (
              <p className="text-[13.5px] text-ink-faint">Nobody is blocked.</p>
            ) : (
              <ul className="space-y-3">
                {blockedItems.map((b) => {
                  const m = team.find((t) => t.id === b.assignee);
                  return (
                    <li key={b.id} className="flex gap-2.5">
                      <Avatar member={m} size={26} ring="#C8402F" />
                      <div className="min-w-0 text-[13px] leading-snug">
                        <p><span className="font-semibold">{m?.name.split(" ")[0] ?? "Unassigned"}</span> <span className="text-ink-faint">{timeAgo(b.createdAt, now).replace(" ago", "")}</span></p>
                        <ItemLink id={b.id} className="text-ink-soft">{cap((b.signals.blockedBy ?? "").replace(/^(a|the) /, ""))}</ItemLink>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card p-5" aria-labelledby="today-title">
            <h2 id="today-title" className="section-title mb-1">What happened today</h2>
            <p className="mb-3 text-[12.5px] text-ink-faint">Shipped or closed in the last 24 hours</p>
            {done.length === 0 ? (
              <p className="text-[13.5px] text-ink-faint">Nothing closed yet today.</p>
            ) : (
              <ul className="space-y-2.5">
                {done.slice(0, 4).map((d) => (
                  <li key={d.id} className="text-[13px] leading-snug">
                    <ItemLink id={d.id}>{d.title}</ItemLink>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[12px] text-ink-faint">
                      <SourceIcon source={d.source} className="h-3 w-3" />
                      {team.find((t) => t.id === d.assignee)?.name.split(" ")[0] ?? d.author}, {timeAgo(d.completedAt!, now)}
                    </p>
                  </li>
                ))}
                {done.length > 4 && <li><Link href="/feed?view=done" className="text-[12.5px] text-ink-soft hover:underline">{done.length - 4} more</Link></li>}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
