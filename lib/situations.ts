import { bucketFor, isSnoozed, scoreItem } from "./priority";
import type { Scored, Situation, WorkItem } from "./types";

/**
 * Groups items into situations.
 *
 * Merge rule (product decision): items are merged ONLY on explicit evidence,
 * i.e. a "fixes" or "references" link (a PR that says "Fixes PAY-1182", a Slack
 * message citing the ticket key) or a link the manager made by hand.
 * "depends_on" links stay separate decisions; "possibly_related" links are only
 * suggested. A situation is ranked by its most urgent member; scores are never summed.
 */
const MERGING = new Set(["fixes", "references"]);

const KIND_RANK: Record<string, number> = { incident: 4, bug: 3, ticket: 2, pr: 1 };

export function buildSituations(items: WorkItem[], now = Date.now()) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const parent = new Map(items.map((i) => [i.id, i.id]));
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(x, r);
    return r;
  };
  const union = (a: string, b: string) => {
    const ra = find(a), rb = find(b);
    if (ra !== rb) parent.set(rb, ra);
  };

  for (const i of items) {
    if (i.split) continue;
    for (const l of i.links ?? []) {
      const t = byId.get(l.to);
      if (t && !t.split && MERGING.has(l.type)) union(i.id, t.id);
    }
    if (i.linkedTo && byId.has(i.linkedTo)) union(i.id, i.linkedTo);
  }

  const groups = new Map<string, WorkItem[]>();
  for (const i of items) groups.set(find(i.id), [...(groups.get(find(i.id)) ?? []), i]);

  const situations: Situation[] = [];
  const situationOf = new Map<string, string>(); // item id -> situation id

  for (const list of groups.values()) {
    const scored = list.map((i) => scoreItem(i, now));
    const live = scored.filter((m) => m.status === "open" && !isSnoozed(m, now));
    const openAny = scored.filter((m) => m.status === "open");
    const status: Situation["status"] = live.length ? "open" : openAny.length ? "snoozed" : "done";
    const pool = live.length ? live : openAny.length ? openAny : scored;

    const anchor = [...scored].sort(
      (a, b) =>
        (KIND_RANK[b.kind] ?? 0) - (KIND_RANK[a.kind] ?? 0) ||
        sev(b) - sev(a) ||
        b.score - a.score ||
        +new Date(a.createdAt) - +new Date(b.createdAt)
    )[0];
    const driver = [...pool].sort((a, b) => b.score - a.score)[0];
    const members = [anchor, ...scored.filter((m) => m.id !== anchor.id).sort((a, b) => b.score - a.score)];

    const s: Situation = {
      id: anchor.id,
      anchor,
      members,
      score: driver.score,
      bucket: bucketFor(driver.score),
      driver,
      status,
      dependsOn: [],
      blocks: [],
      possiblyRelated: [],
    };
    situations.push(s);
    for (const m of list) situationOf.set(m.id, s.id);
  }

  // Relationships between situations (never merged).
  const sById = new Map(situations.map((s) => [s.id, s]));
  for (const i of items) {
    const from = situationOf.get(i.id)!;
    for (const l of i.links ?? []) {
      const to = situationOf.get(l.to);
      if (!to || to === from) continue;
      if (l.type === "depends_on") {
        addOnce(sById.get(from)!.dependsOn, to);
        addOnce(sById.get(to)!.blocks, from);
      }
      if (l.type === "possibly_related") {
        const A = sById.get(from)!, B = sById.get(to)!;
        if (!dismissedBetween(A, B)) {
          addOnce(A.possiblyRelated, to);
          addOnce(B.possiblyRelated, from);
        }
      }
    }
  }

  return { situations, situationOf, byId: sById };
}

/** "Not related" made on any member of either situation, about any member of the other. */
function dismissedBetween(a: Situation, b: Situation) {
  const ids = (s: Situation) => new Set(s.members.map((m) => m.id));
  const aIds = ids(a), bIds = ids(b);
  return (
    a.members.some((m) => (m.dismissedRelated ?? []).some((d) => bIds.has(d))) ||
    b.members.some((m) => (m.dismissedRelated ?? []).some((d) => aIds.has(d)))
  );
}

function sev(i: Scored) {
  return i.signals.severity === "sev1" ? 3 : i.signals.severity === "sev2" ? 2 : i.signals.severity === "sev3" ? 1 : 0;
}

function addOnce(arr: string[], v: string) {
  if (!arr.includes(v)) arr.push(v);
}

/** Open situations, most urgent first. */
export function rankSituations(situations: Situation[]) {
  return situations
    .filter((s) => s.status === "open")
    .sort((a, b) => b.score - a.score || +new Date(b.anchor.createdAt) - +new Date(a.anchor.createdAt));
}

/** The member that needs the manager's decision, if any. */
export function decisionOf(s: Situation) {
  return s.members.find((m) => m.status === "open" && m.signals.waitingOnManager) ?? null;
}

export const waitingOnYou = (s: Situation) => s.members.some((m) => m.status === "open" && m.signals.waitingOnManager);
export const hasBlocked = (s: Situation) => s.members.some((m) => m.status === "open" && m.signals.blocked);
