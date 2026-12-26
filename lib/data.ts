"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { buildMockItems, team as mockTeam } from "./mockData";
import type { Member, ThreadEntry, WorkItem } from "./types";

/**
 * Data layer with two interchangeable backends:
 *  - Supabase, when NEXT_PUBLIC_SUPABASE_URL + NEXT_PUBLIC_SUPABASE_ANON_KEY are set
 *  - Built-in mock data + localStorage, otherwise (zero-setup demo)
 */
export type Patch = Partial<
  Pick<WorkItem, "status" | "assignee" | "snoozedUntil" | "completedAt" | "linkedTo" | "split" | "dismissedRelated">
> & {
  appendThread?: ThreadEntry;
};

export interface DataSource {
  kind: "supabase" | "mock";
  load(): Promise<{ items: WorkItem[]; team: Member[] }>;
  update(item: WorkItem, patch: Patch): Promise<void>;
  reset(): Promise<void>;
}

const LS_KEY = "workradar:v1:overrides";

function readOverrides(): Record<string, Patch & { thread?: ThreadEntry[] }> {
  try {
    return JSON.parse(localStorage.getItem(LS_KEY) || "{}");
  } catch {
    return {};
  }
}

const mockSource: DataSource = {
  kind: "mock",
  async load() {
    const overrides = readOverrides();
    const items = buildMockItems().map((i) => {
      const o = overrides[i.id];
      if (!o) return i;
      const { appendThread: _a, thread, ...rest } = o;
      return { ...i, ...rest, thread: [...i.thread, ...(thread ?? [])] };
    });
    return { items, team: mockTeam };
  },
  async update(item, patch) {
    try {
      const all = readOverrides();
      const prev = all[item.id] ?? {};
      const { appendThread, ...rest } = patch;
      all[item.id] = { ...prev, ...rest, thread: [...(prev.thread ?? []), ...(appendThread ? [appendThread] : [])] };
      localStorage.setItem(LS_KEY, JSON.stringify(all));
    } catch {
      /* storage unavailable: change stays in memory for this session */
    }
  },
  async reset() {
    try {
      localStorage.removeItem(LS_KEY);
    } catch {}
  },
};

type Row = {
  id: string; source: string; kind: string; ref: string; title: string; summary: string; author: string;
  people: string[]; assignee: string | null; status: string; created_at: string; due_at: string | null;
  completed_at: string | null; snoozed_until: string | null; signals: WorkItem["signals"];
  thread: ThreadEntry[]; related: string[]; links: WorkItem["links"] | null;
  linked_to: string | null; split: boolean | null; dismissed_related: string[] | null;
};

const fromRow = (r: Row): WorkItem => ({
  id: r.id, source: r.source as WorkItem["source"], kind: r.kind as WorkItem["kind"], ref: r.ref, title: r.title,
  summary: r.summary, author: r.author, people: r.people ?? [], assignee: r.assignee,
  status: r.status as WorkItem["status"], createdAt: r.created_at, dueAt: r.due_at, completedAt: r.completed_at,
  snoozedUntil: r.snoozed_until, signals: r.signals ?? {}, thread: r.thread ?? [], related: r.related ?? [],
  links: r.links ?? [], linkedTo: r.linked_to, split: !!r.split, dismissedRelated: r.dismissed_related ?? [],
});

function supabaseSource(client: SupabaseClient): DataSource {
  return {
    kind: "supabase",
    async load() {
      const [items, members] = await Promise.all([
        client.from("work_items").select("*"),
        client.from("team_members").select("id,name,role,color").order("name"),
      ]);
      if (items.error) throw items.error;
      if (members.error) throw members.error;
      return { items: (items.data as Row[]).map(fromRow), team: members.data as Member[] };
    },
    async update(item, patch) {
      const { appendThread, ...rest } = patch;
      const row: Record<string, unknown> = {};
      if ("status" in rest) row.status = rest.status;
      if ("assignee" in rest) row.assignee = rest.assignee;
      if ("snoozedUntil" in rest) row.snoozed_until = rest.snoozedUntil;
      if ("completedAt" in rest) row.completed_at = rest.completedAt;
      if ("linkedTo" in rest) row.linked_to = rest.linkedTo;
      if ("split" in rest) row.split = rest.split;
      if ("dismissedRelated" in rest) row.dismissed_related = rest.dismissedRelated;
      if (appendThread) row.thread = [...item.thread, appendThread];
      const { error } = await client.from("work_items").update(row).eq("id", item.id);
      if (error) throw error;
    },
    async reset() {
      /* Re-run supabase/seed.sql in the Supabase SQL editor to reset shared demo data. */
    },
  };
}

let cached: DataSource | null = null;
export function getDataSource(): DataSource {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  cached = url && anon ? supabaseSource(createClient(url, anon, { auth: { persistSession: false } })) : mockSource;
  return cached;
}
