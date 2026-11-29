"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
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

/** Tells first-time visitors once that dotted words are French and how to see the English. */
export function GlossTip() {
  // The server can't know whether the tip was dismissed, so it renders nothing until hydration.
  const hidden = useSyncExternalStore(subscribe, seen, () => true);
  if (hidden) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
    listeners.forEach((l) => l());
  };

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 flex items-start gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-float md:inset-x-auto md:bottom-5 md:left-24 md:max-w-sm"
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
