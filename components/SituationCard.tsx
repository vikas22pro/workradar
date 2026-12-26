"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { nextStepForSituation } from "@/lib/nextStep";
import { decisionOf } from "@/lib/situations";
import { useStore } from "@/lib/store";
import type { Situation } from "@/lib/types";
import { ItemActions, SnoozeMenu, AssignMenu } from "./ItemActions";
import { Avatar, BucketPill, ReasonChips, SourceIcon, SourceTag, dueLabel, sourceLabel, timeAgo } from "./ui";

const edge = { now: "before:bg-now", today: "before:bg-today-dot", fyi: "before:bg-transparent" };

export function SituationCard({ s, all, detailed = false }: { s: Situation; all: Map<string, Situation>; detailed?: boolean }) {
  const router = useRouter();
  const { team, now, markDone, resolveMany, snoozeMany, unsnoozeMany, assign, linkTo, notRelated } = useStore();
  const [confirm, setConfirm] = useState(false);
  const multi = s.members.length > 1;
  const owner = team.find((m) => m.id === s.anchor.assignee);
  const decision = decisionOf(s);
  const sources = [...new Set(s.members.map((m) => sourceLabel[m.source]))];
  const openIds = s.members.filter((m) => m.status === "open").map((m) => m.id);
  const due = s.members.find((m) => m.status === "open" && m.dueAt)?.dueAt;
  const title = (id: string) => all.get(id)?.anchor.title ?? id;
  const live = s.status === "open";

  return (
    <article
      onClick={() => router.push(`/items/${s.id}`)}
      className={`card relative cursor-pointer overflow-hidden p-4 pl-5 before:absolute before:inset-y-0 before:left-0 before:w-[3px] hover:border-line-strong ${live ? edge[s.bucket] : "before:bg-transparent"}`}
    >
      <div className="flex items-start gap-3">
        {!multi && <Avatar member={owner} size={30} ring={s.anchor.signals.blocked && live ? "#C8402F" : undefined} />}
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-ink-faint">
            {multi ? (
              <span>Situation: {s.members.length} linked items across {sources.join(", ")}</span>
            ) : (
              <>
                <SourceTag source={s.anchor.source} refText={s.anchor.ref} />
                <span>{timeAgo(s.anchor.createdAt, now)}</span>
              </>
            )}
            {due && live && <span className={`font-medium ${new Date(due).getTime() - now < 8 * 3600_000 ? "text-now" : "text-ink-soft"}`}>{dueLabel(due, now)}</span>}
          </div>
          <h3 className="text-[15.5px] font-semibold leading-snug">
            <Link href={`/items/${s.id}`} onClick={(e) => e.stopPropagation()} className="focus-visible:underline">{s.anchor.title}</Link>
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {s.status === "done" ? (
              <span className="rounded-full bg-fyi-tint px-2 py-0.5 text-[12px] font-semibold text-fyi">Resolved</span>
            ) : s.status === "snoozed" ? (
              <span className="rounded-full bg-paper px-2 py-0.5 text-[12px] font-medium text-ink-soft">Snoozed</span>
            ) : (
              <BucketPill bucket={s.bucket} score={s.score} />
            )}
            <span className="text-[12px] text-ink-soft">Why:</span>
            <ReasonChips reasons={s.driver.reasons} />
            {multi && s.driver.id !== s.anchor.id && <span className="text-[12px] text-ink-faint">Ranked by its most urgent item, {s.driver.ref}</span>}
          </div>
        </div>

        <div className="hidden shrink-0 md:block" onClick={(e) => e.stopPropagation()}>
          {multi ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {live && <AssignMenu label="Assign owner" current={s.anchor.assignee} onPick={(m) => assign(s.anchor.id, m)} />}
              {s.status === "snoozed" ? (
                <button className="btn" onClick={() => unsnoozeMany(s.members.map((m) => m.id))}>Unsnooze</button>
              ) : live ? (
                <SnoozeMenu onPick={(until, label) => snoozeMany(openIds, until, label)} />
              ) : null}
              {live && !confirm && <button className="btn" onClick={() => setConfirm(true)}>Resolve</button>}
              {confirm && (
                <span className="flex items-center gap-1.5 rounded-md bg-paper px-2 py-1 text-[12.5px]">
                  Close all {openIds.length} items?
                  <button className="btn btn-primary" onClick={() => { resolveMany(openIds, s.anchor.ref); setConfirm(false); }}>Resolve</button>
                  <button className="btn" onClick={() => setConfirm(false)}>Cancel</button>
                </span>
              )}
            </div>
          ) : (
            <ItemActions item={s.anchor} />
          )}
        </div>
      </div>

      {live && (
        <p className="mt-3 rounded-md bg-paper px-3 py-2 text-[13.5px]">
          <span className="font-semibold">Next step:</span> {nextStepForSituation(s, team)}
        </p>
      )}

      {multi && (detailed || live) && (
        <ul className="mt-3 overflow-hidden rounded-lg border border-line text-[13px]" onClick={(e) => e.stopPropagation()}>
          {s.members.map((m) => {
            const isDecision = decision?.id === m.id;
            return (
              <li key={m.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-3 py-2 last:border-b-0 ${isDecision ? "bg-today-tint" : ""}`}>
                <span className="flex w-[190px] shrink-0 items-center gap-1.5 text-[12px] text-ink-faint">
                  <SourceIcon source={m.source} className="h-3.5 w-3.5" /> {sourceLabel[m.source]} {m.ref}
                </span>
                <Link href={`/items/${m.id}`} className={`min-w-0 flex-1 hover:underline ${m.status === "done" ? "text-ink-faint line-through" : ""}`}>
                  {isDecision && <span className="font-semibold">Your decision: </span>}
                  {m.title}
                </Link>
                {m.status === "open" ? (
                  <button className="btn px-2 py-1 text-[12px]" onClick={() => markDone(m.id)}>Done</button>
                ) : (
                  <span className="text-[12px] text-fyi">Done</span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-2 space-y-1 text-[12.5px] text-ink-soft" onClick={(e) => e.stopPropagation()}>
        {s.dependsOn.length > 0 && (
          <p>
            Depends on (separate decisions):{" "}
            {s.dependsOn.map((d, i) => (
              <span key={d}>{i > 0 && ", "}<Link className="text-ink hover:underline" href={`/items/${d}`}>{short(title(d))}</Link></span>
            ))}
          </p>
        )}
        {s.blocks.length > 0 && (
          <p>
            Blocks:{" "}
            {s.blocks.map((d, i) => (
              <span key={d}>{i > 0 && ", "}<Link className="text-ink hover:underline" href={`/items/${d}`}>{short(title(d))}</Link></span>
            ))}
          </p>
        )}
        {live && s.possiblyRelated.map((d) => (
          <p key={d} className="flex flex-wrap items-center gap-2">
            <span>Possibly related, not merged: <Link className="text-ink hover:underline" href={`/items/${d}`}>{short(title(d))}</Link></span>
            <button className="btn px-2 py-0.5 text-[12px]" onClick={() => linkTo(s.anchor.id, d, short(title(d)))}>Link</button>
            <button className="btn px-2 py-0.5 text-[12px]" onClick={() => notRelated(s.anchor.id, d)}>Not related</button>
          </p>
        ))}
      </div>

      <div className="mt-3 md:hidden" onClick={(e) => e.stopPropagation()}>
        {multi ? (
          live && <div className="flex flex-wrap gap-1.5"><AssignMenu label="Assign owner" current={s.anchor.assignee} onPick={(m) => assign(s.anchor.id, m)} /><SnoozeMenu onPick={(u, l) => snoozeMany(openIds, u, l)} /><button className="btn" onClick={() => resolveMany(openIds, s.anchor.ref)}>Resolve</button></div>
        ) : (
          <ItemActions item={s.anchor} />
        )}
      </div>
    </article>
  );
}

export function short(t: string) {
  const words = t.replace(/^Sev-\d: /, "").split(" ");
  return words.length > 7 ? words.slice(0, 7).join(" ") + "…" : t.replace(/^Sev-\d: /, "");
}
