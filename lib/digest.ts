import { nextStepForSituation } from "./nextStep";
import { buildSituations, rankSituations, waitingOnYou } from "./situations";
import type { Brief, DigestLine, Member, Situation, WorkItem } from "./types";

/** Deterministic facts behind the digest. The counts shown in the UI always come from here, never from the model. */
export function digestFacts(items: WorkItem[], now = Date.now()) {
  const { situations } = buildSituations(items, now);
  const ranked = rankSituations(situations);
  const needsYou = ranked.filter((s) => s.bucket === "now");
  const waiting = ranked.filter(waitingOnYou);
  const blockedItems = ranked.flatMap((s) => s.members.filter((m) => m.status === "open" && m.signals.blocked));
  const blockedPeople = [...new Set(blockedItems.map((b) => b.assignee).filter(Boolean))] as string[];
  const riskItems = ranked.flatMap((s) => s.members.filter((m) => m.status === "open" && m.signals.deliveryRisk));
  const riskLabels = [...new Set(riskItems.map((r) => r.signals.deliveryRisk!))];
  return { ranked, needsYou, waiting, blockedItems, blockedPeople, riskItems, riskLabels };
}

export type DigestFacts = ReturnType<typeof digestFacts>;

const who = (s: Situation, team: Member[]) => {
  const d = s.members.find((m) => m.signals.waitingOnManager) ?? s.driver;
  const m = team.find((t) => t.id === d.assignee);
  return (m && d.author === m.id ? m.name : d.author.split(" (")[0]).split(" ")[0];
};

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Rule-based digest: fallback when no model is configured or the call fails. Same shape as the AI digest. */
export function rulesBrief(items: WorkItem[], team: Member[], now = Date.now()): Brief {
  const f = digestFacts(items, now);
  const first = (id: string) => team.find((m) => m.id === id)?.name.split(" ")[0] ?? id;
  const top = f.needsYou[0] ?? f.ranked[0];

  const needsYou: DigestLine = top
    ? { text: `Start with: ${nextStepForSituation(top, team)}`, itemIds: [top.id] }
    : { text: "Nothing urgent right now.", itemIds: [] };
  const waitingOnYou: DigestLine = f.waiting.length
    ? { text: f.waiting.slice(0, 3).map((s) => who(s, team)).join(", ") + (f.waiting.length > 3 ? ` and ${f.waiting.length - 3} more` : "") + ".", itemIds: f.waiting.slice(0, 3).map((s) => s.id) }
    : { text: "No decisions waiting on you.", itemIds: [] };
  const blocked: DigestLine = f.blockedPeople.length
    ? { text: f.blockedPeople.map(first).join(", ") + ".", itemIds: f.blockedItems.map((b) => b.id) }
    : { text: "Nobody is blocked.", itemIds: [] };
  const deliveryRisk: DigestLine = f.riskItems.length
    ? { text: `${cap(f.riskItems.map((r) => r.signals.riskNote ?? r.ref).join(", "))}.`, itemIds: f.riskItems.map((r) => r.id) }
    : { text: "No delivery risks flagged.", itemIds: [] };

  const incident = f.ranked.find((s) => s.anchor.kind === "incident");
  const headline = !f.ranked.length
    ? "All clear. Nothing needs your attention right now."
    : `${f.waiting.length} ${f.waiting.length === 1 ? "decision is" : "decisions are"} waiting on you` +
      (incident && f.riskLabels.length ? `, and a live incident puts ${f.riskLabels[0]} at risk.` : f.blockedPeople.length ? `, and ${f.blockedPeople.length} people are blocked.` : ".");

  return { engine: "rules", generatedAt: new Date(now).toISOString(), headline, needsYou, waitingOnYou, blocked, deliveryRisk };
}

