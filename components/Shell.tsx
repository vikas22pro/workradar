"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { manager } from "@/lib/mockData";
import { rankOpen } from "@/lib/priority";
import { buildSituations, rankSituations } from "@/lib/situations";
import { useStore } from "@/lib/store";
import { Avatar } from "./ui";

export function Logo({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
      <circle cx="12" cy="12" r="10" stroke="#18202F" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="5.5" stroke="#18202F" strokeWidth="1.4" opacity=".45" />
      <path d="M12 12 19 5" stroke="#18202F" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="15.6" cy="8.6" r="1.7" fill="#C8402F" />
    </svg>
  );
}

const nav = [
  { href: "/", label: "Today" },
  { href: "/feed", label: "All priorities" },
  { href: "/search", label: "Search", kbd: "/" },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { items, team, source, resetDemo, toast, dismissToast, now, state } = useStore();

  const ranked = useMemo(() => rankOpen(items, now), [items, now]);
  const actNow = useMemo(() => rankSituations(buildSituations(items, now).situations).filter((s) => s.bucket === "now").length, [items, now]);
  const blockedBy = useMemo(() => {
    const m = new Map<string, number>();
    ranked.filter((i) => i.signals.blocked && i.assignee).forEach((i) => m.set(i.assignee!, (m.get(i.assignee!) ?? 0) + 1));
    return m;
  }, [ranked]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) && !t.isContentEditable) {
        e.preventDefault();
        router.push("/search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <div className="min-h-screen lg:flex">
      <aside className="border-b border-line bg-panel lg:sticky lg:top-0 lg:h-screen lg:w-[244px] lg:shrink-0 lg:border-b-0 lg:border-r">
        <div className="flex h-full flex-col">
          <Link href="/" className="flex items-center gap-2.5 px-5 pb-4 pt-5">
            <Logo />
            <span className="text-[17px] font-bold tracking-[-0.02em]">WorkRadar</span>
          </Link>

          <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0" aria-label="Main">
            {nav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active(n.href) ? "page" : undefined}
                className={`flex items-center justify-between gap-3 whitespace-nowrap rounded-md px-3 py-2 text-[14px] font-medium ${
                  active(n.href) ? "bg-paper text-ink" : "text-ink-soft hover:bg-paper hover:text-ink"
                }`}
              >
                {n.label}
                {n.href === "/feed" && actNow > 0 && (
                  <span className="rounded-full bg-now px-1.5 text-[11px] font-semibold text-white">{actNow}</span>
                )}
                {n.kbd && <kbd className="hidden rounded border border-line px-1.5 text-[11px] text-ink-faint lg:inline">{n.kbd}</kbd>}
              </Link>
            ))}
          </nav>

          <div className={`mt-6 px-5 ${team.length ? "hidden lg:block" : "hidden"}`}>
            <p className="mb-2 text-[12px] font-medium text-ink-faint">Your team</p>
            <ul className="space-y-0.5">
              {team.map((m) => {
                const n = blockedBy.get(m.id);
                return (
                  <li key={m.id}>
                    <Link href={`/feed?person=${m.id}`} className="-mx-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-paper">
                      <Avatar member={m} size={22} ring={n ? "#C8402F" : undefined} />
                      <span className="flex-1 truncate text-[13px]">{m.name}</span>
                      {n ? <span className="text-[11.5px] font-semibold text-now">Blocked</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-auto hidden space-y-3 border-t border-line px-5 py-4 text-[12px] text-ink-faint lg:block">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${state === "error" ? "bg-now" : "bg-fyi"}`} />
              {source === "supabase" ? "Live data: Supabase" : "Demo data (mock)"}
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {source === "mock" && (
                <button className="underline-offset-2 hover:text-ink hover:underline" onClick={resetDemo}>Reset demo</button>
              )}
              {/* Full page loads on purpose: the simulate flag is read when data loads. */}
              <a className="underline-offset-2 hover:text-ink hover:underline" href="/?simulate=empty">Empty state</a>
              <a className="underline-offset-2 hover:text-ink hover:underline" href="/?simulate=error">Error state</a>
            </div>
            <div className="flex items-center gap-2 pt-1 text-ink-soft">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-ink text-[10px] font-semibold text-white">PN</span>
              <span className="leading-tight">{manager.name}<br /><span className="text-ink-faint">Engineering manager</span></span>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1180px]">{children}</div>
      </main>

      {toast && (
        <div role="status" aria-live="polite" className="toast-in fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-lg bg-ink px-4 py-2.5 text-[13px] text-white shadow-lift">
          <span>{toast.message}</span>
          {toast.undo && <button className="font-semibold text-[#9FD8D1] hover:underline" onClick={toast.undo}>Undo</button>}
          <button aria-label="Dismiss" className="text-white/60 hover:text-white" onClick={dismissToast}>×</button>
        </div>
      )}
    </div>
  );
}
