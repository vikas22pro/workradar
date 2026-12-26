"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { AssignMenu, ItemActions, SnoozeMenu } from "@/components/ItemActions";
import { short } from "@/components/SituationCard";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Avatar, BucketPill, SourceIcon, dueLabel, sourceLabel, timeAgo } from "@/components/ui";
import { manager } from "@/lib/mockData";
import { nextStepForItem, nextStepForSituation } from "@/lib/nextStep";
import { isSnoozed } from "@/lib/priority";
import { buildSituations, decisionOf } from "@/lib/situations";
import { useStore } from "@/lib/store";
import type { Member, Reason, Situation } from "@/lib/types";

const sourceAction: Record<string, string> = { slack: "Open in Slack", jira: "Open in Jira", github: "Open in GitHub", email: "Open in email" };

export default function DetailPage() {
  const { id } = useParams<{ id: string }>();
  const { state, error, items, team, reload, now } = useStore();
  const built = useMemo(() => buildSituations(items, now), [items, now]);

  if (state === "loading") return <LoadingState rows={3} />;
  if (state === "error") return <ErrorState message={error} onRetry={reload} />;
  const sid = built.situationOf.get(id);
  const s = sid ? built.byId.get(sid) : undefined;
  if (!s) return <EmptyState tone="search" title="This item isn't on your radar" body="It may have been removed from the source tool, or the link is wrong." action={<Link className="btn" href="/feed">Back to all priorities</Link>} />;

  return s.members.length > 1 ? <SituationView s={s} all={built.byId} focus={id} team={team} now={now} /> : <ItemView s={s} all={built.byId} team={team} now={now} />;
}

function Back() {
  return (
    <Link href="/feed" className="mb-5 inline-flex items-center gap-1 text-[13px] text-ink-soft hover:text-ink">
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><path d="M10 3 5 8l5 5" /></svg>
      All priorities
    </Link>
  );
}

function Status({ s, now }: { s: Situation; now: number }) {
  const a = s.anchor;
  if (s.status === "done") return <span className="rounded-full bg-fyi-tint px-2.5 py-0.5 text-[13px] font-semibold text-fyi">Resolved</span>;
  if (s.status === "snoozed" || isSnoozed(a, now))
    return <span className="rounded-full bg-paper px-2.5 py-0.5 text-[13px] font-medium text-ink-soft">Snoozed{a.snoozedUntil ? ` until ${new Date(a.snoozedUntil).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}` : ""}</span>;
  return <BucketPill bucket={s.bucket} score={s.score} />;
}

function Why({ reasons, note }: { reasons: Reason[]; note: string }) {
  const max = Math.max(...reasons.map((r) => r.points), 1);
  return (
    <section className="card p-5">
      <h2 className="section-title mb-1">Why it&apos;s ranked here</h2>
      <p className="mb-4 text-[13px] text-ink-faint">{note}</p>
      {reasons.length === 0 ? (
        <p className="text-[13.5px] text-ink-soft">No urgency signals. This is for your information.</p>
      ) : (
        <ul className="space-y-2.5">
          {reasons.map((r) => (
            <li key={r.label} className="text-[13px]">
              <div className="mb-1 flex justify-between"><span>{r.label}</span><span className="text-ink-faint">+{r.points}</span></div>
              <div className="h-1.5 rounded-full bg-paper"><div className="h-1.5 rounded-full bg-ink" style={{ width: `${(r.points / max) * 100}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Relations({ s, all }: { s: Situation; all: Map<string, Situation> }) {
  const { linkTo, notRelated } = useStore();
  const t = (id: string) => short(all.get(id)?.anchor.title ?? id);
  if (!s.dependsOn.length && !s.blocks.length && !s.possiblyRelated.length) return null;
  return (
    <section>
      <h2 className="section-title mb-3">Connected situations</h2>
      <div className="space-y-2 text-[14px]">
        {s.dependsOn.map((d) => (
          <div key={d} className="card flex items-center justify-between gap-3 px-4 py-3"><span><span className="text-ink-faint">Depends on (separate decision):</span> <Link className="font-medium hover:underline" href={`/items/${d}`}>{t(d)}</Link></span></div>
        ))}
        {s.blocks.map((d) => (
          <div key={d} className="card flex items-center justify-between gap-3 px-4 py-3"><span><span className="text-ink-faint">Blocks:</span> <Link className="font-medium hover:underline" href={`/items/${d}`}>{t(d)}</Link></span></div>
        ))}
        {s.status === "open" && s.possiblyRelated.map((d) => (
          <div key={d} className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <span><span className="text-ink-faint">Possibly related, not merged:</span> <Link className="font-medium hover:underline" href={`/items/${d}`}>{t(d)}</Link></span>
            <span className="flex gap-1.5">
              <button className="btn px-2 py-1 text-[12px]" onClick={() => linkTo(s.anchor.id, d, t(d))}>Link</button>
              <button className="btn px-2 py-1 text-[12px]" onClick={() => notRelated(s.anchor.id, d)}>Not related</button>
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

function SituationView({ s, all, focus, team, now }: { s: Situation; all: Map<string, Situation>; focus: string; team: Member[]; now: number }) {
  const { markDone, reopen, splitOut, assign, snoozeMany, unsnoozeMany, resolveMany } = useStore();
  const [confirm, setConfirm] = useState(false);
  const decision = decisionOf(s);
  const owner = team.find((m) => m.id === s.anchor.assignee);
  const openIds = s.members.filter((m) => m.status === "open").map((m) => m.id);
  const name = (a: string) => team.find((m) => m.id === a)?.name ?? (a === manager.id ? "You" : a);
  const timeline = s.members
    .flatMap((m) => m.thread.map((t) => ({ ...t, source: m.source, ref: m.ref })))
    .sort((a, b) => +new Date(a.at) - +new Date(b.at));
  const linkedBy = s.members.flatMap((m) => m.links.filter((l) => l.type === "fixes" || l.type === "references").map(() => m.ref));
  const others = s.members.filter((m) => m.id !== s.driver.id && m.status === "open");

  return (
    <div>
      <Back />
      <header className="mb-6 border-b border-line pb-6">
        <p className="mb-2 text-[13px] text-ink-faint">Situation: {s.members.length} linked items, grouped by explicit references to {s.anchor.ref}</p>
        <h1 className="max-w-[60ch] text-[26px] font-bold leading-tight tracking-[-0.02em]">{s.anchor.title}</h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Status s={s} now={now} />
          {s.status === "open" ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <AssignMenu label="Assign owner" current={s.anchor.assignee} onPick={(m) => assign(s.anchor.id, m)} />
              <SnoozeMenu onPick={(u, l) => snoozeMany(openIds, u, l)} />
              {!confirm ? (
                <button className="btn btn-primary" onClick={() => setConfirm(true)}>Resolve situation</button>
              ) : (
                <span className="flex items-center gap-1.5 rounded-md bg-paper px-2 py-1 text-[13px]">
                  Close all {openIds.length} items?
                  <button className="btn btn-primary" onClick={() => { resolveMany(openIds, s.anchor.ref); setConfirm(false); }}>Resolve</button>
                  <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
                </span>
              )}
            </div>
          ) : s.status === "snoozed" ? (
            <button className="btn" onClick={() => unsnoozeMany(s.members.map((m) => m.id))}>Unsnooze</button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          {s.status === "open" && (
            <section className="rounded-card border border-ink/10 bg-[#EEF2F7] p-5">
              <h2 className="mb-1.5 text-[13px] font-semibold text-ink-soft">Suggested next step</h2>
              <p className="text-[16px] font-medium leading-snug">{nextStepForSituation(s, team)}</p>
            </section>
          )}

          <section>
            <h2 className="section-title mb-1">Items in this situation</h2>
            <p className="mb-3 text-[13px] text-ink-faint">Each decision keeps its own action. Split an item out if it doesn&apos;t belong.</p>
            <ul className="card overflow-hidden text-[14px]">
              {s.members.map((m) => (
                <li key={m.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 last:border-b-0 ${decision?.id === m.id ? "bg-today-tint" : ""} ${focus === m.id && focus !== s.anchor.id ? "ring-2 ring-inset ring-ink/20" : ""}`}>
                  <span className="flex w-[78px] shrink-0 items-center gap-1.5 text-[12px] font-semibold text-ink-soft"><SourceIcon source={m.source} className="h-3.5 w-3.5" />{sourceLabel[m.source]}</span>
                  <span className={`min-w-0 flex-1 ${m.status === "done" ? "text-ink-faint line-through" : ""}`}>
                    {decision?.id === m.id && <span className="font-semibold">Your decision: </span>}
                    <span className="text-ink-faint">{m.ref}</span> {m.title}
                  </span>
                  <span className="flex gap-1.5">
                    <a href="#" onClick={(e) => e.preventDefault()} className="btn px-2 py-1 text-[12px]" title="Source links are disabled in the demo">{sourceAction[m.source]}</a>
                    {m.status === "open" ? (
                      <button className="btn px-2 py-1 text-[12px]" onClick={() => markDone(m.id)}>Done</button>
                    ) : (
                      <button className="btn px-2 py-1 text-[12px]" onClick={() => reopen(m.id)}>Reopen</button>
                    )}
                    {m.id !== s.anchor.id && <button className="btn px-2 py-1 text-[12px]" onClick={() => splitOut(m.id)}>Split</button>}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="section-title mb-3">What happened, across {[...new Set(s.members.map((m) => sourceLabel[m.source]))].join(", ")}</h2>
            <ol className="space-y-3 border-l-2 border-line pl-4">
              {timeline.map((t, i) => (
                <li key={i} className="text-[14px] leading-snug">
                  <span className="mr-1.5 inline-flex items-center gap-1 rounded border border-line px-1.5 text-[11.5px] font-semibold text-ink-soft"><SourceIcon source={t.source} className="h-3 w-3" />{sourceLabel[t.source]}</span>
                  <span className="font-semibold">{t.system ? "You" : name(t.author)}</span> <span className="text-ink-faint">{timeAgo(t.at, now)}</span>
                  <p className={t.system ? "text-ink-faint" : ""}>{t.system ? `${t.text} in WorkRadar` : t.text}</p>
                </li>
              ))}
            </ol>
          </section>

          <Relations s={s} all={all} />
        </div>

        <aside className="space-y-6">
          <Why
            reasons={s.driver.reasons}
            note={`Ranked by its most urgent item, ${s.driver.ref} (${s.driver.score}).${others.length ? ` ${others.map((o) => `${o.ref} scores ${o.score}`).join(", ")}.` : ""} Scores are not added together.`}
          />
          <section className="card divide-y divide-line text-[13.5px]">
            <div className="flex items-center justify-between p-4"><span className="text-ink-faint">Owner</span><span className="flex items-center gap-2 font-medium"><Avatar member={owner} size={22} />{owner?.name ?? "Unassigned"}</span></div>
            {s.blocks.length > 0 && <div className="flex items-start justify-between gap-4 p-4"><span className="text-ink-faint">Blocks</span><span className="text-right font-medium">{s.blocks.map((b) => short(all.get(b)?.anchor.title ?? b)).join(", ")}</span></div>}
            <div className="flex items-start justify-between gap-4 p-4"><span className="text-ink-faint">Grouped by</span><span className="text-right font-medium">References to {s.anchor.ref} in {[...new Set(linkedBy)].join(", ") || "manual link"}</span></div>
          </section>
        </aside>
      </div>
    </div>
  );
}

function ItemView({ s, all, team, now }: { s: Situation; all: Map<string, Situation>; team: Member[]; now: number }) {
  const item = s.anchor;
  const owner = team.find((m) => m.id === item.assignee);
  const people = team.filter((m) => item.people.includes(m.id) && m.id !== item.assignee);
  const authorName = (a: string) => team.find((m) => m.id === a)?.name ?? (a === manager.id ? `${manager.name} (you)` : a);

  return (
    <div>
      <Back />
      <header className="mb-6 border-b border-line pb-6">
        <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-faint">
          <span className="inline-flex items-center gap-1.5"><SourceIcon source={item.source} className="h-4 w-4" />{sourceLabel[item.source]}</span>
          <span>{item.ref}</span>
          <span>Opened {timeAgo(item.createdAt, now)}</span>
          {item.split && <span className="text-ink-soft">Split out of a situation by you</span>}
        </div>
        <h1 className="max-w-[60ch] text-[26px] font-bold leading-tight tracking-[-0.02em]">{item.title}</h1>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {item.status === "done" ? <span className="rounded-full bg-fyi-tint px-2.5 py-0.5 text-[13px] font-semibold text-fyi">Done</span> : <Status s={s} now={now} />}
            {item.dueAt && item.status === "open" && <span className="text-[13px] font-medium text-now">{dueLabel(item.dueAt, now)}</span>}
          </div>
          <ItemActions item={item} size="lg" />
        </div>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-8">
          <section className="rounded-card border border-ink/10 bg-[#EEF2F7] p-5">
            <h2 className="mb-1.5 text-[13px] font-semibold text-ink-soft">Suggested next step</h2>
            <p className="text-[16px] font-medium leading-snug">{nextStepForItem(item, team)}</p>
          </section>
          <section>
            <h2 className="section-title mb-2">Summary</h2>
            <p className="max-w-[68ch] text-[15px] leading-relaxed text-ink-soft">{item.summary}</p>
          </section>
          <section>
            <h2 className="section-title mb-3">Activity</h2>
            {item.thread.length === 0 ? (
              <p className="text-[14px] text-ink-faint">No comments in the source tool yet.</p>
            ) : (
              <ol className="space-y-4">
                {item.thread.map((t, idx) => {
                  const m = team.find((x) => x.id === t.author);
                  return t.system ? (
                    <li key={idx} className="flex items-center gap-2 pl-1 text-[13px] text-ink-faint">
                      <span className="h-1.5 w-1.5 rounded-full bg-ink-faint" />
                      <span><span className="font-medium text-ink-soft">You</span> {t.text.charAt(0).toLowerCase() + t.text.slice(1)} in WorkRadar, {timeAgo(t.at, now)}</span>
                    </li>
                  ) : (
                    <li key={idx} className="flex gap-3">
                      {m ? <Avatar member={m} size={28} /> : <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-line text-[11px] font-semibold text-ink-soft">{t.author.charAt(0)}</span>}
                      <div className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-3.5 py-2.5">
                        <p className="mb-0.5 text-[12.5px]"><span className="font-semibold">{authorName(t.author)}</span> <span className="text-ink-faint">{timeAgo(t.at, now)}</span></p>
                        <p className="text-[14px] leading-snug">{t.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
          <Relations s={s} all={all} />
        </div>

        <aside className="space-y-6">
          <Why reasons={item.reasons} note={`Score ${item.score} of 100, from these signals`} />
          <section className="card divide-y divide-line text-[13.5px]">
            <div className="flex items-center justify-between p-4"><span className="text-ink-faint">Owner</span><span className="flex items-center gap-2 font-medium"><Avatar member={owner} size={22} />{owner?.name ?? "Unassigned"}</span></div>
            {people.length > 0 && <div className="flex items-center justify-between p-4"><span className="text-ink-faint">Also involved</span><span className="flex -space-x-1.5">{people.map((p) => <Avatar key={p.id} member={p} size={22} />)}</span></div>}
            <div className="flex items-center justify-between p-4"><span className="text-ink-faint">From</span><span className="max-w-[60%] truncate text-right font-medium">{authorName(item.author)}</span></div>
            {item.signals.blockedBy && <div className="flex items-start justify-between gap-4 p-4"><span className="text-ink-faint">Blocked by</span><span className="text-right font-medium text-now">{item.signals.blockedBy.charAt(0).toUpperCase() + item.signals.blockedBy.slice(1)}</span></div>}
            <div className="p-4">
              <a href="#" onClick={(e) => e.preventDefault()} className="btn w-full justify-center" title="Demo data: links to the source tool are disabled">{sourceAction[item.source]}</a>
              <p className="mt-2 text-center text-[11.5px] text-ink-faint">Source links are disabled in the demo</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
