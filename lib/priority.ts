import type { Bucket, Reason, Scored, WorkItem } from "./types";

/**
 * Deterministic, explainable priority scoring.
 *
 * Product decision: ranking is rules-based (not LLM) so it is predictable,
 * testable, free to run on every render, and every score can show its reasons.
 * The LLM is used where language matters: the written brief.
 */
const HOUR = 3600_000;

export function scoreItem(item: WorkItem, now = Date.now()): Scored {
  const s = item.signals ?? {};
  const reasons: Reason[] = [];
  const add = (label: string, points: number) => reasons.push({ label, points });

  if (s.severity === "sev1") add("Sev-1 incident", 45);
  if (s.severity === "sev2") add("Sev-2 incident", 35);
  if (s.severity === "sev3") add("Sev-3 bug", 10);
  if (s.customerImpact) add("Customers affected", 20);
  if (s.waitingOnManager) add("Waiting on you", 25);
  else if (s.mentionsManager) add("You were mentioned", 10);
  if (s.blocked) add("Teammate blocked", 20);
  if (s.releaseBlocker) add("Release blocker", 15);
  if (s.exec) add("From leadership or a key customer", 10);
  if (s.linkedIncident) add("Fixes a live incident", 25);
  if (s.reviewRequested) add("Review requested", 8);
  if (s.staleHours && s.staleHours >= 24) add(`Waiting ${s.staleHours}h`, 10);
  if (!item.assignee && s.customerImpact) add("Nobody owns it", 15);
  else if (!item.assignee && s.unassigned) add("Nobody owns it", 10);

  if (item.dueAt) {
    const left = new Date(item.dueAt).getTime() - now;
    if (left < 0) add("Overdue", 25);
    else if (left < 8 * HOUR) add("Due in the next 8 hours", 15);
    else if (left < 24 * HOUR) add("Due within a day", 8);
  }

  const ageH = (now - new Date(item.createdAt).getTime()) / HOUR;
  if (reasons.length && ageH > 3 && s.blocked) add("Blocked for 3h+", 5);

  const score = Math.min(100, reasons.reduce((t, r) => t + r.points, 0));
  return { ...item, score, bucket: bucketFor(score), reasons: reasons.sort((a, b) => b.points - a.points) };
}

export function bucketFor(score: number): Bucket {
  if (score >= 45) return "now";
  if (score >= 20) return "today";
  return "fyi";
}

export const bucketLabel: Record<Bucket, string> = {
  now: "Act now",
  today: "Today",
  fyi: "FYI",
};

export function isSnoozed(item: WorkItem, now = Date.now()) {
  return !!item.snoozedUntil && new Date(item.snoozedUntil).getTime() > now;
}

/** Open, not snoozed, highest score first. */
export function rankOpen(items: WorkItem[], now = Date.now()): Scored[] {
  return items
    .filter((i) => i.status === "open" && !isSnoozed(i, now))
    .map((i) => scoreItem(i, now))
    .sort((a, b) => b.score - a.score || +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function doneToday(items: WorkItem[], now = Date.now()) {
  return items
    .filter((i) => i.status === "done" && i.completedAt && now - +new Date(i.completedAt) < 24 * HOUR)
    .sort((a, b) => +new Date(b.completedAt!) - +new Date(a.completedAt!));
}
