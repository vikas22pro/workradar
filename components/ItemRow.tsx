"use client";

import { useRouter } from "next/navigation";
import { isSnoozed } from "@/lib/priority";
import { useStore } from "@/lib/store";
import type { Scored } from "@/lib/types";
import { ItemActions } from "./ItemActions";
import { Avatar, BucketPill, ReasonChips, SourceTag, dueLabel, timeAgo } from "./ui";

const edge = { now: "before:bg-now", today: "before:bg-today-dot", fyi: "before:bg-transparent" };

export function ItemRow({ item, showActions = true, tag }: { item: Scored; showActions?: boolean; tag?: string }) {
  const router = useRouter();
  const { team, now } = useStore();
  const owner = team.find((m) => m.id === item.assignee);
  const snoozed = isSnoozed(item, now);

  return (
    <article
      onClick={() => router.push(`/items/${item.id}`)}
      className={`card group relative cursor-pointer overflow-hidden p-4 pl-5 before:absolute before:inset-y-0 before:left-0 before:w-[3px] hover:border-line-strong ${item.status === "open" && !snoozed ? edge[item.bucket] : "before:bg-transparent"}`}
    >
      <div className="flex items-start gap-3">
        <Avatar member={owner} size={30} ring={item.signals.blocked && item.status === "open" ? "#C8402F" : undefined} />
        <div className="min-w-0 flex-1">
          <div className="mb-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <SourceTag source={item.source} refText={item.ref} />
            <span className="text-[12px] text-ink-faint">{timeAgo(item.createdAt, now)}</span>
            {item.dueAt && item.status === "open" && (
              <span className={`text-[12px] font-medium ${new Date(item.dueAt).getTime() - now < 8 * 3600_000 ? "text-now" : "text-ink-soft"}`}>{dueLabel(item.dueAt, now)}</span>
            )}
          </div>
          <h3 className="text-[15px] font-semibold leading-snug text-ink">
            <a href={`/items/${item.id}`} onClick={(e) => { e.preventDefault(); router.push(`/items/${item.id}`); }} className="focus:outline-none focus-visible:underline">
              {item.title}
            </a>
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {item.status === "done" ? (
              <span className="rounded-full bg-fyi-tint px-2 py-0.5 text-[12px] font-semibold text-fyi">Done</span>
            ) : snoozed ? (
              <span className="rounded-full bg-paper px-2 py-0.5 text-[12px] font-medium text-ink-soft">
                Snoozed until {new Date(item.snoozedUntil!).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}
              </span>
            ) : (
              <BucketPill bucket={item.bucket} score={item.score} />
            )}
            <ReasonChips reasons={item.reasons} />
            {tag && <span className="text-[12px] font-medium text-ink">{tag}</span>}
          </div>
        </div>
        {showActions && (
          <div className="hidden shrink-0 md:block">
            <ItemActions item={item} />
          </div>
        )}
      </div>
      {showActions && (
        <div className="mt-3 md:hidden">
          <ItemActions item={item} />
        </div>
      )}
    </article>
  );
}
