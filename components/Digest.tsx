"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { digestFacts, rulesBrief } from "@/lib/digest";
import { useStore } from "@/lib/store";
import type { Brief, DigestLine } from "@/lib/types";

/** Concise AI digest: one headline plus one line per question the manager asks herself. Counts come from rules. */
export function Digest() {
  const { items, team, state, now } = useStore();
  const [brief, setBrief] = useState<Brief | null>(null);
  const [loading, setLoading] = useState(false);
  const reqId = useRef(0);
  const facts = useMemo(() => digestFacts(items, now), [items, now]);

  const signature = useMemo(
    () => items.map((i) => `${i.id}:${i.status}:${i.assignee}:${i.snoozedUntil ?? ""}:${i.linkedTo ?? ""}:${i.split ? 1 : 0}`).join("|"),
    [items]
  );

  const generate = useCallback(async () => {
    const id = ++reqId.current;
    setLoading(true);
    try {
      const res = await fetch("/api/summary", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items, team, now: Date.now() }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const data: Brief = await res.json();
      if (id === reqId.current) setBrief(data);
    } catch {
      if (id === reqId.current) setBrief({ ...rulesBrief(items, team), note: "Couldn't reach the digest service: showing the rule-based digest." });
    } finally {
      if (id === reqId.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, team]);

  useEffect(() => {
    if (state !== "ready") return;
    const t = setTimeout(generate, 400);
    return () => clearTimeout(t);
  }, [generate, state]);

  const cols: { key: keyof Pick<Brief, "needsYou" | "waitingOnYou" | "blocked" | "deliveryRisk">; label: string; count: string; color: string; bar: string }[] = [
    { key: "needsYou", label: "Needs you now", count: String(facts.needsYou.length), color: "#B23A26", bar: "#C8402F" },
    { key: "waitingOnYou", label: "Waiting on you", count: String(facts.waiting.length), color: "#4A5568", bar: "#18202F" },
    { key: "blocked", label: "Blocked", count: `${facts.blockedPeople.length} ${facts.blockedPeople.length === 1 ? "person" : "people"}`, color: "#8A5A00", bar: "#D9930D" },
    { key: "deliveryRisk", label: "Delivery risk", count: facts.riskLabels[0] ?? "none", color: "#0F6E66", bar: "#127A72" },
  ];

  return (
    <section className="card px-5 pb-3 pt-4" aria-labelledby="digest-title" aria-busy={loading}>
      <div className="mb-3 flex items-start justify-between gap-3">
        {brief ? (
          <h2 id="digest-title" className={`text-[16.5px] font-semibold leading-snug ${loading ? "opacity-60" : ""}`}>{brief.headline}</h2>
        ) : (
          <div id="digest-title" className="skeleton h-5 w-3/4" />
        )}
        <button className="btn shrink-0" onClick={generate} disabled={loading} aria-label="Regenerate digest">
          <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v2.8h-2.8" /></svg>
          {loading ? "Writing…" : "Regenerate"}
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cols.map((c) => (
          <div key={c.key} className="border-t-[3px] pt-2 text-[13.5px] leading-snug" style={{ borderColor: c.bar }}>
            <p className="font-semibold">
              {c.label} <span className="tabular-nums" style={{ color: c.color }}>{c.count}</span>
            </p>
            {brief ? <Line line={brief[c.key]} /> : <div className="skeleton mt-1 h-4 w-5/6" />}
          </div>
        ))}
      </div>
      {brief && (
        <p className="mt-3 border-t border-line pt-2 text-[12px] text-ink-faint">
          {brief.engine === "claude"
            ? `AI digest by Claude (${brief.model}), ${new Date(brief.generatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}. Counts and ranking come from WorkRadar's rules.`
            : `${brief.note ?? "Rule-based digest."} Counts and ranking come from WorkRadar's rules.`}
        </p>
      )}
    </section>
  );
}

function Line({ line }: { line: DigestLine }) {
  return (
    <p className="mt-0.5 text-ink-soft">
      {line.itemIds.length ? (
        <Link href={`/items/${line.itemIds[0]}`} className="hover:text-ink hover:underline">{line.text}</Link>
      ) : (
        line.text
      )}
    </p>
  );
}
