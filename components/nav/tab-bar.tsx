"use client";

import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { CarnetIcon, ListIcon, MapIcon, PlusIcon } from "@/components/ui/icons";
import { Fr } from "@/components/ui/fr";
import { cn } from "@/lib/cn";
import { copy, textOf, type Term } from "@/lib/copy";

/** `segment` is the first folder under (main): null for the map, "liste", "spots", "carnet", "sessions", "partie"… */
type Tab = { href: string; label: Term | string; icon: (p: { className?: string }) => ReactNode; match: (s: string | null) => boolean };

const TABS: Tab[] = [
  { href: "/", label: copy.nav.map, icon: MapIcon, match: (s) => s === null },
  { href: "/liste", label: copy.nav.list, icon: ListIcon, match: (s) => s === "liste" || s === "spots" },
  { href: "/carnet", label: copy.nav.carnet, icon: CarnetIcon, match: (s) => s === "carnet" || s === "sessions" },
];

/** Remembers that the visitor picked a view themselves, so the `default-view` flag stops redirecting. */
function rememberChoice() {
  document.cookie = "pk_view_chosen=1; path=/; max-age=31536000; samesite=lax";
}

function TabLink({ tab, active, vertical }: { tab: Tab; active: boolean; vertical?: boolean }) {
  const Icon = tab.icon;
  return (
    <Link
      href={tab.href}
      onClick={rememberChoice}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl px-3 text-[11px] font-medium transition-colors",
        vertical && "w-16 py-2",
        active ? "text-ink" : "text-ink-3 hover:text-ink-2",
      )}
    >
      <Icon className={cn("size-6 transition-transform", active && "scale-105")} />
      <span>
        <Fr term={tab.label} />
      </span>
      <span className={cn("mt-0.5 h-[3px] w-3 rounded-full transition-colors", active ? "bg-terra" : "bg-transparent")} />
    </Link>
  );
}

/**
 * Mobile: a bottom bar with the terracotta "+ Partie" button in the middle. It sits in the layout's
 * flow (not fixed), so the content area ends where the bar starts and nothing has to guess its height.
 * Desktop: a slim left rail.
 * `logSlot` is the Partie button, rendered by the server so the `session-logging-enabled` flag can hide it.
 */
export function TabBar({ logSlot }: { logSlot: ReactNode }) {
  // On dynamic routes the active segment is request data, so the highlight streams in; the bar itself is static.
  return (
    <Suspense fallback={<Bars segment={undefined} logSlot={logSlot} />}>
      <ActiveBars logSlot={logSlot} />
    </Suspense>
  );
}

function ActiveBars({ logSlot }: { logSlot: ReactNode }) {
  return <Bars segment={useSelectedLayoutSegment()} logSlot={logSlot} />;
}

/** `segment` undefined means "not known yet": no tab is highlighted. */
function Bars({ segment, logSlot }: { segment: string | null | undefined; logSlot: ReactNode }) {
  const pathname = segment;
  const [map, list, carnet] = TABS;

  return (
    <>
      <nav
        aria-label="Main"
        className="safe-bottom relative z-30 order-last shrink-0 border-t border-line/80 bg-paper md:hidden"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-4 items-center px-2">
          <TabLink tab={map} active={pathname !== undefined && map.match(pathname)} />
          <TabLink tab={list} active={pathname !== undefined && list.match(pathname)} />
          <div className="flex justify-center">{logSlot}</div>
          <TabLink tab={carnet} active={pathname !== undefined && carnet.match(pathname)} />
        </div>
      </nav>

      <nav
        aria-label="Main"
        className="hidden h-dvh w-20 shrink-0 flex-col items-center gap-2 border-r border-line bg-paper py-5 md:flex"
      >
        <Link href="/" aria-label={copy.appName} className="mb-4 rounded-lg p-1">
          <LogoMark className="h-12 w-auto" />
        </Link>
        {TABS.map((tab) => (
          <TabLink key={tab.href} tab={tab} active={pathname !== undefined && tab.match(pathname)} vertical />
        ))}
        <div className="mt-2">{logSlot}</div>
        <Link href="/a-propos" className="mt-auto text-[11px] text-ink-3 hover:text-ink">
          <Fr term={copy.nav.about} />
        </Link>
      </nav>
    </>
  );
}

export function LogButton({ href = "/partie/nouvelle" }: { href?: string }) {
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-0.5 text-[11px] font-medium text-terra"
      aria-label={textOf(copy.log.title)}
    >
      <span className="-mt-5 flex size-14 items-center justify-center rounded-full bg-terra text-paper shadow-float ring-4 ring-paper transition-transform group-active:scale-95 md:mt-0 md:size-12">
        <PlusIcon className="size-6" />
      </span>
      <span>
        <Fr term={copy.nav.log} />
      </span>
    </Link>
  );
}

export function LogButtonPlaceholder() {
  return <span className="-mt-5 block size-14 md:mt-0 md:size-12" aria-hidden />;
}
