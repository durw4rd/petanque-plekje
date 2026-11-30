"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useSyncExternalStore } from "react";
import { Fr } from "@/components/ui/fr";
import { CloseIcon } from "@/components/ui/icons";
import { copy } from "@/lib/copy";

const KEY = "plekje:gloss-tip";
const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
const seen = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true;
  }
};

/** Forms with a sticky Save bar at the bottom (log or edit a game, add a pitch): the tip would cover it. */
const FORM_PAGE = /^\/(partie\/|terrain\/nouveau|sessions\/[^/]+\/modifier)/;

/**
 * Tells first-time visitors once that dotted words are French and how to see the English.
 * Reading the path needs a Suspense boundary under Cache Components; the tip renders nothing on the server anyway.
 */
export function GlossTip() {
  return (
    <Suspense fallback={null}>
      <Tip />
    </Suspense>
  );
}

function Tip() {
  const pathname = usePathname();
  // The server can't know whether the tip was dismissed, so it renders nothing until hydration.
  const hidden = useSyncExternalStore(subscribe, seen, () => true);
  // On a form it waits for the next page instead of being dismissed.
  if (hidden || FORM_PAGE.test(pathname)) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    listeners.forEach((l) => l());
  };

  return (
    <div
      role="status"
      className="absolute inset-x-3 bottom-3 z-40 flex items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-float md:inset-x-auto md:bottom-5 md:left-4 md:max-w-sm"
    >
      <p className="flex-1 leading-snug">
        <Fr term={copy.gloss.hello} />{" "}
        {copy.gloss.tip}{" "}
        <Link href="/a-propos#lexique" onClick={dismiss} className="underline underline-offset-4">
          {copy.about.lexicon.en}
        </Link>
      </p>
      <button
        type="button"
        onClick={dismiss}
        className="-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-full text-paper/80 hover:bg-paper/10 hover:text-paper"
        aria-label={copy.gloss.dismiss}
      >
        <CloseIcon className="size-4" />
      </button>
    </div>
  );
}
