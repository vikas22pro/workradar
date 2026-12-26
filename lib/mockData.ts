import seed from "@/data/seed.json";
import type { Member, ThreadEntry, WorkItem } from "./types";

const MIN = 60_000;

type SeedItem = (typeof seed.items)[number] & { dueMin?: number; completedMin?: number };

/** Builds the demo dataset with timestamps relative to `now`, so it always looks like this morning. */
export function buildMockItems(now = Date.now()): WorkItem[] {
  return (seed.items as SeedItem[]).map((s) => ({
    id: s.id,
    source: s.source as WorkItem["source"],
    kind: s.kind as WorkItem["kind"],
    ref: s.ref,
    title: s.title,
    summary: s.summary,
    author: s.author,
    people: s.people,
    assignee: s.assignee,
    status: s.status as WorkItem["status"],
    createdAt: new Date(now - s.createdMin * MIN).toISOString(),
    dueAt: s.dueMin != null ? new Date(now + s.dueMin * MIN).toISOString() : null,
    completedAt: s.completedMin != null ? new Date(now - s.completedMin * MIN).toISOString() : null,
    snoozedUntil: null,
    signals: s.signals as WorkItem["signals"],
    thread: (s.thread ?? []).map(
      (t): ThreadEntry => ({ author: t.author, text: t.text, at: new Date(now - t.min * MIN).toISOString() })
    ),
    related: s.related ?? [],
    links: ((s as { links?: WorkItem["links"] }).links ?? []) as WorkItem["links"],
    linkedTo: null,
    split: false,
    dismissedRelated: [],
  }));
}

export const team: Member[] = seed.team;
export const manager = seed.manager;

export function memberName(id: string | null | undefined) {
  if (!id) return "Unassigned";
  return team.find((m) => m.id === id)?.name ?? (id === manager.id ? manager.name : id);
}
export function firstName(id: string | null | undefined) {
  return memberName(id).split(" ")[0];
}
