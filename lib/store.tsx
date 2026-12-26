"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getDataSource, type Patch } from "./data";
import { manager } from "./mockData";
import type { Member, ThreadEntry, WorkItem } from "./types";

type LoadState = "loading" | "ready" | "error";

interface Toast {
  id: number;
  message: string;
  undo?: () => void;
}

interface Store {
  state: LoadState;
  error?: string;
  items: WorkItem[];
  team: Member[];
  source: "supabase" | "mock";
  now: number;
  reload: () => void;
  resetDemo: () => Promise<void>;
  assign: (id: string, memberId: string) => void;
  markDone: (id: string) => void;
  reopen: (id: string) => void;
  snooze: (id: string, until: Date, label: string) => void;
  unsnooze: (id: string) => void;
  snoozeMany: (ids: string[], until: Date, label: string) => void;
  unsnoozeMany: (ids: string[]) => void;
  resolveMany: (ids: string[], label: string) => void;
  linkTo: (id: string, targetId: string, label: string) => void;
  splitOut: (id: string) => void;
  notRelated: (id: string, otherId: string) => void;
  toast: Toast | null;
  dismissToast: () => void;
}

const Ctx = createContext<Store | null>(null);

function simulateFlag(): string | null {
  if (typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search).get("simulate");
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const ds = useMemo(() => getDataSource(), []);
  const [state, setState] = useState<LoadState>("loading");
  const [error, setError] = useState<string>();
  const [items, setItems] = useState<WorkItem[]>([]);
  const [team, setTeam] = useState<Member[]>([]);
  const [now, setNow] = useState(() => Date.now());
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const load = useCallback(async () => {
    setState("loading");
    setError(undefined);
    try {
      const flag = simulateFlag();
      if (flag === "error") {
        await new Promise((r) => setTimeout(r, 600));
        throw new Error("Couldn't reach Jira and GitHub (simulated outage).");
      }
      const data = await ds.load();
      setItems(flag === "empty" ? [] : data.items);
      setTeam(data.team);
      setNow(Date.now());
      setState("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong while loading your team's work.");
      setState("error");
    }
  }, [ds]);

  useEffect(() => {
    load();
    const t = setInterval(() => setNow(Date.now()), 60_000); // snoozes wake up on their own
    return () => clearInterval(t);
  }, [load]);

  const showToast = useCallback((message: string, undo?: () => void) => {
    clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, undo });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  }, []);

  /** Optimistic update: change the UI first, persist, roll back if the write fails. */
  const apply = useCallback(
    (id: string, patch: Patch, message: string, undoPatch?: Patch) => {
      const before = items.find((i) => i.id === id);
      if (!before) return;
      const log: ThreadEntry = { author: manager.id, text: message, at: new Date().toISOString(), system: true };
      const next: WorkItem = { ...before, ...stripAppend(patch), thread: [...before.thread, log] };
      setItems((all) => all.map((i) => (i.id === id ? next : i)));
      ds.update(before, { ...patch, appendThread: log }).catch(() => {
        setItems((all) => all.map((i) => (i.id === id ? before : i)));
        showToast("Couldn't save that change. Check your connection and try again.");
      });
      showToast(
        message,
        undoPatch
          ? () => {
              setItems((all) => all.map((i) => (i.id === id ? before : i)));
              ds.update(next, { ...undoPatch, appendThread: { ...log, text: `Undid: ${message}` } }).catch(() => {});
              setToast(null);
            }
          : undefined
      );
    },
    [items, ds, showToast]
  );

  /** Same as apply, for several items at once, with one toast and one undo. */
  const applyMany = useCallback(
    (ids: string[], patchFor: (i: WorkItem) => Patch, message: string, undoFor?: (i: WorkItem) => Patch) => {
      const befores = items.filter((i) => ids.includes(i.id));
      if (!befores.length) return;
      const at = new Date().toISOString();
      const nexts = befores.map((b) => {
        const log: ThreadEntry = { author: manager.id, text: message, at, system: true };
        const p = patchFor(b);
        return { before: b, patch: p, log, next: { ...b, ...stripAppend(p), thread: [...b.thread, log] } as WorkItem };
      });
      setItems((all) => all.map((i) => nexts.find((n) => n.before.id === i.id)?.next ?? i));
      Promise.all(nexts.map((n) => ds.update(n.before, { ...n.patch, appendThread: n.log }))).catch(() => {
        setItems((all) => all.map((i) => befores.find((b) => b.id === i.id) ?? i));
        showToast("Couldn't save that change. Check your connection and try again.");
      });
      showToast(
        message,
        undoFor
          ? () => {
              setItems((all) => all.map((i) => befores.find((b) => b.id === i.id) ?? i));
              nexts.forEach((n) => ds.update(n.next, { ...undoFor(n.before), appendThread: { ...n.log, text: `Undid: ${message}` } }).catch(() => {}));
              setToast(null);
            }
          : undefined
      );
    },
    [items, ds, showToast]
  );

  const name = useCallback((id: string) => team.find((m) => m.id === id)?.name ?? id, [team]);

  const value: Store = {
    state,
    error,
    items,
    team,
    source: ds.kind,
    now,
    reload: load,
    resetDemo: async () => {
      await ds.reset();
      await load();
      showToast("Demo data reset");
    },
    assign: (id, memberId) => {
      const prev = items.find((i) => i.id === id)?.assignee ?? null;
      apply(id, { assignee: memberId }, `Assigned to ${name(memberId)}`, { assignee: prev });
    },
    markDone: (id) =>
      apply(id, { status: "done", completedAt: new Date().toISOString() }, "Marked done", {
        status: "open",
        completedAt: null,
      }),
    reopen: (id) => apply(id, { status: "open", completedAt: null }, "Reopened"),
    snooze: (id, until, label) => apply(id, { snoozedUntil: until.toISOString() }, `Snoozed until ${label}`, { snoozedUntil: null }),
    unsnooze: (id) => apply(id, { snoozedUntil: null }, "Back in your feed"),
    snoozeMany: (ids, until, label) =>
      applyMany(ids, () => ({ snoozedUntil: until.toISOString() }), `Snoozed until ${label}`, (b) => ({ snoozedUntil: b.snoozedUntil ?? null })),
    unsnoozeMany: (ids) => applyMany(ids, () => ({ snoozedUntil: null }), "Back in your priorities"),
    resolveMany: (ids, label) =>
      applyMany(
        ids.filter((id) => items.find((i) => i.id === id)?.status === "open"),
        () => ({ status: "done", completedAt: new Date().toISOString() }),
        `Resolved: ${label}`,
        (b) => ({ status: b.status, completedAt: b.completedAt ?? null })
      ),
    linkTo: (id, targetId, label) => {
      const b = items.find((i) => i.id === id);
      apply(id, { linkedTo: targetId, split: false }, `Linked to ${label}`, { linkedTo: b?.linkedTo ?? null, split: !!b?.split });
    },
    splitOut: (id) => {
      const b = items.find((i) => i.id === id);
      apply(id, { split: true, linkedTo: null }, "Split into its own situation", { split: !!b?.split, linkedTo: b?.linkedTo ?? null });
    },
    notRelated: (id, otherId) => {
      const b = items.find((i) => i.id === id);
      const prev = b?.dismissedRelated ?? [];
      apply(id, { dismissedRelated: [...prev, otherId] }, "Marked as not related", { dismissedRelated: prev });
    },
    toast,
    dismissToast: () => setToast(null),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function stripAppend(p: Patch) {
  const { appendThread: _a, ...rest } = p;
  return rest;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}
