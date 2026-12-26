"use client";

import { useEffect, useRef, useState } from "react";
import { isSnoozed } from "@/lib/priority";
import { useStore } from "@/lib/store";
import type { WorkItem } from "@/lib/types";
import { Avatar } from "./ui";

function useOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function snoozeOptions(now = new Date()) {
  const inHour = new Date(now.getTime() + 3600_000);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  const monday = new Date(now);
  monday.setDate(now.getDate() + (((8 - now.getDay()) % 7) || 7));
  monday.setHours(9, 0, 0, 0);
  const t = (d: Date) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return [
    { label: "1 hour", hint: t(inHour), until: inHour, toast: t(inHour) },
    { label: "Tomorrow morning", hint: "9:00 am", until: tomorrow, toast: "tomorrow 9:00 am" },
    { label: "Next week", hint: "Mon 9:00 am", until: monday, toast: "Monday 9:00 am" },
  ];
}

export function AssignMenu({ label = "Assign", current, onPick }: { label?: string; current?: string | null; onPick: (memberId: string) => void }) {
  const { team } = useStore();
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><circle cx="6.5" cy="5" r="2.5" /><path d="M2 13.5c.6-2.4 2.3-3.5 4.5-3.5s3.9 1.1 4.5 3.5M12.5 4.5v4M10.5 6.5h4" strokeLinecap="round" /></svg>
        {label}
      </button>
      {open && (
        <div role="menu" className="menu right-0">
          {team.map((m) => (
            <button role="menuitem" key={m.id} className="menu-item" onClick={() => { onPick(m.id); setOpen(false); }}>
              <Avatar member={m} size={20} />
              <span className="flex-1">{m.name}</span>
              {current === m.id && <span className="text-[11px] text-ink-faint">Current</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function SnoozeMenu({ onPick }: { onPick: (until: Date, label: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useOutside(open, () => setOpen(false));
  return (
    <div ref={ref} className="relative" onClick={(e) => e.stopPropagation()}>
      <button className="btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden><circle cx="8" cy="8.5" r="5.5" /><path d="M8 5.5v3l2 1.5M3 2.5 1.5 4M13 2.5 14.5 4" /></svg>
        Snooze
      </button>
      {open && (
        <div role="menu" className="menu right-0">
          {snoozeOptions().map((o) => (
            <button role="menuitem" key={o.label} className="menu-item justify-between" onClick={() => { onPick(o.until, o.toast); setOpen(false); }}>
              <span>{o.label}</span>
              <span className="text-[12px] text-ink-faint">{o.hint}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ItemActions({ item, size = "sm" }: { item: WorkItem; size?: "sm" | "lg" }) {
  const { assign, markDone, reopen, snooze, unsnooze, now } = useStore();
  const snoozed = isSnoozed(item, now);
  const big = size === "lg";

  if (item.status === "done")
    return (
      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        <span className="text-[13px] font-medium text-fyi">Done</span>
        <button className="btn" onClick={() => reopen(item.id)}>Reopen</button>
      </div>
    );

  return (
    <div className="relative flex flex-wrap items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
      <AssignMenu label={big && item.assignee ? "Reassign" : "Assign"} current={item.assignee} onPick={(m) => assign(item.id, m)} />
      {snoozed ? <button className="btn" onClick={() => unsnooze(item.id)}>Unsnooze</button> : <SnoozeMenu onPick={(u, l) => snooze(item.id, u, l)} />}
      <button className={big ? "btn btn-primary" : "btn"} onClick={() => markDone(item.id)}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m3 8.5 3 3 7-7" /></svg>
        Mark done
      </button>
    </div>
  );
}
