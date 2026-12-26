export type Source = "slack" | "jira" | "github" | "email";
export type Kind = "incident" | "bug" | "ticket" | "pr" | "ci" | "deploy" | "message" | "email";
export type Status = "open" | "done";
export type Bucket = "now" | "today" | "fyi";

export interface Member {
  id: string;
  name: string;
  role: string;
  color: string;
}

export interface Signals {
  severity?: "sev1" | "sev2" | "sev3";
  customerImpact?: boolean;
  blocked?: boolean;
  blockedBy?: string;
  waitingOnManager?: boolean;
  mentionsManager?: boolean;
  reviewRequested?: boolean;
  staleHours?: number;
  exec?: boolean;
  releaseBlocker?: boolean;
  linkedIncident?: boolean;
  unassigned?: boolean;
  deliveryRisk?: string; // e.g. "Thursday's release"
  riskNote?: string; // short name used in the digest, e.g. "3DS incident"
}

/**
 * Relationships between items.
 * - fixes / references: explicit evidence (a PR that says "Fixes PAY-1182", a message citing the key) -> merged into one situation
 * - depends_on: a separate decision that waits on another -> shown, never merged
 * - possibly_related: inferred (same time window, no shared reference) -> suggested, never merged automatically
 */
export type LinkType = "fixes" | "references" | "depends_on" | "possibly_related";
export interface Link {
  to: string;
  type: LinkType;
}

export interface ThreadEntry {
  author: string; // member id or free-text name
  text: string;
  at: string; // ISO
  system?: boolean; // action logged by WorkRadar
}

export interface WorkItem {
  id: string;
  source: Source;
  kind: Kind;
  ref: string;
  title: string;
  summary: string;
  author: string;
  people: string[];
  assignee: string | null;
  status: Status;
  createdAt: string;
  dueAt?: string | null;
  completedAt?: string | null;
  snoozedUntil?: string | null;
  signals: Signals;
  thread: ThreadEntry[];
  related: string[];
  links: Link[];
  /** Manager overrides */
  linkedTo?: string | null; // manually linked into another item's situation
  split?: boolean; // split out of its situation (ignores its explicit links)
  dismissedRelated?: string[]; // "Not related" on possibly-related suggestions
}

export interface Reason {
  label: string;
  points: number;
}

export interface Scored extends WorkItem {
  score: number;
  bucket: Bucket;
  reasons: Reason[];
}

/** A situation: one or more items that explicitly reference each other. */
export interface Situation {
  id: string; // anchor item id
  anchor: Scored;
  members: Scored[]; // anchor first
  score: number; // most urgent member's score (never summed)
  bucket: Bucket;
  driver: Scored; // the member that sets the score
  status: "open" | "snoozed" | "done";
  dependsOn: string[]; // situation ids this one waits on
  blocks: string[]; // situation ids waiting on this one
  possiblyRelated: string[]; // situation ids suggested, not merged
}

export interface DigestLine {
  text: string;
  itemIds: string[];
}

/** Shape returned by /api/summary, whichever engine produced it. Counts are computed by rules, never by the model. */
export interface Brief {
  engine: "claude" | "rules";
  model?: string;
  generatedAt: string;
  headline: string;
  needsYou: DigestLine;
  waitingOnYou: DigestLine;
  blocked: DigestLine;
  deliveryRisk: DigestLine;
  note?: string;
}
