import type { Member, Situation, WorkItem } from "./types";

/** Rule-based "suggested next step" for an item. */
export function nextStepForItem(i: WorkItem, team: Member[]) {
  const owner = team.find((m) => m.id === i.assignee)?.name.split(" ")[0];
  const s = i.signals;
  if (i.status === "done") return "Nothing to do. This is closed.";
  if (s.linkedIncident && s.waitingOnManager) return `Approve ${i.ref} so ${owner ?? "the author"} can ship the fix for the live incident.`;
  if (s.blocked && s.waitingOnManager) return `Unblock ${owner ?? "the owner"}, who is waiting on ${s.blockedBy}. Only you can approve this.`;
  if (s.blocked) return `Unblock ${owner ?? "the owner"}, who is waiting on ${s.blockedBy}. A nudge to the owning team usually clears this.`;
  if (s.customerImpact && !i.assignee) return "Assign an owner now and acknowledge the customer so they know it's being handled.";
  if (s.waitingOnManager && i.dueAt)
    return `Reply to ${i.author.split(" (")[0]} before ${new Date(i.dueAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`;
  if (s.waitingOnManager) return "This needs your decision. Respond, or delegate it with Assign.";
  if (s.severity) return `Check in with ${owner ?? "the owner"} on the ETA and post an update for Support.`;
  if (s.unassigned) return "Nobody owns this yet. Assign it to someone on the team.";
  return "No action needed from you. Snooze it or mark it done once you've read it.";
}

/** A situation's next step comes from the member that needs you, else the one driving its rank. */
export function nextStepForSituation(s: Situation, team: Member[]) {
  const decision = s.members.find((m) => m.status === "open" && m.signals.waitingOnManager);
  const base = nextStepForItem(decision ?? s.driver, team);
  if (s.dependsOn.length && decision) return base.replace(/\.$/, "") + ", once its dependencies are clear.";
  return base;
}
