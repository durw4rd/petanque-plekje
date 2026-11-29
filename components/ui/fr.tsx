"use client";

import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import type { Term } from "@/lib/copy";

/** Ancestors whose tap does something; inside them the word flips, elsewhere it fades. */
const CONTROL = "a,button,[role=tab],label,summary";
/** How long the English stays when it shows on its own or after a tap. */
const SHOW_MS = 2200;
const HOVER_MS = 120;

/* ------------------------------------------------------------------ */
/* The conductor: one word at a time turns to English, every few       */
/* seconds, picking the visible word that waited longest. Words that   */
/* just came into view have waited forever, so they go first.          */
/* ------------------------------------------------------------------ */

type Entry = { play: () => void; last: number };
const inView = new Set<Entry>();
let timer: number | undefined;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function schedule() {
  if (timer !== undefined || inView.size === 0 || reducedMotion()) return;
  timer = window.setTimeout(
    () => {
      timer = undefined;
      if (!document.hidden) {
        let next: Entry | null = null;
        for (const e of inView) if (!next || e.last < next.last) next = e;
        if (next) {
          next.last = Date.now();
          next.play();
        }
      }
      schedule();
    },
    3500 + Math.random() * 1500,
  );
}

/**
 * A French word that now and then turns into its English. Plain strings render as they are, so
 * call sites can pass any copy entry.
 *
 * - Inside a link, button or tab it flips like a card; in headings and running text it fades.
 *   That's CSS (`.fr-hint` in globals.css), keyed off where the word sits.
 * - It plays on its own (see the conductor above), on hover and keyboard focus, and on a tap
 *   when it isn't inside a control. There's no long press, so the phone's own link menu and
 *   text selection work as usual.
 * - Both texts share one grid cell, so the layout doesn't move. Screen readers get the French
 *   with the English after it; the visual English layer is hidden from them.
 * - With reduced motion it doesn't play on its own, and the swap is instant.
 */
export function Fr({ term, className }: { term: Term | string; className?: string }) {
  if (typeof term === "string") return <>{term}</>;
  return <Hint term={term} className={className} />;
}

function Hint({ term, className }: { term: Term; className?: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const inControl = useRef(false);
  const hovering = useRef(false);
  const hideTimer = useRef<number | undefined>(undefined);
  const hoverTimer = useRef<number | undefined>(undefined);
  const [english, setEnglish] = useState(false);

  useEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const ctl = el.parentElement?.closest<HTMLElement>(CONTROL) ?? null;
    inControl.current = Boolean(ctl);
    // Plain text joins the tab order so keyboard users can reveal it too.
    if (!ctl) el.tabIndex = 0;

    const showFor = (ms: number) => {
      window.clearTimeout(hideTimer.current);
      setEnglish(true);
      hideTimer.current = window.setTimeout(() => !hovering.current && setEnglish(false), ms);
    };
    const entry: Entry = { play: () => showFor(SHOW_MS), last: 0 };

    const observer = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          inView.add(entry);
          schedule();
        } else inView.delete(entry);
      },
      { threshold: 1 },
    );
    observer.observe(el);

    const target = ctl ?? el;
    const onFocus = () => target.matches(":focus-visible") && setEnglish(true);
    const onBlur = () => setEnglish(false);
    target.addEventListener("focus", onFocus);
    target.addEventListener("blur", onBlur);
    return () => {
      observer.disconnect();
      inView.delete(entry);
      target.removeEventListener("focus", onFocus);
      target.removeEventListener("blur", onBlur);
      window.clearTimeout(hideTimer.current);
      window.clearTimeout(hoverTimer.current);
    };
  }, []);

  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    hovering.current = true;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setEnglish(true), HOVER_MS);
  };
  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    hovering.current = false;
    window.clearTimeout(hoverTimer.current);
    setEnglish(false);
  };
  // A tap on plain text shows the English for a moment; inside a control the tap does its job.
  const onClick = (e: MouseEvent) => {
    if (inControl.current || (e.nativeEvent as globalThis.PointerEvent).pointerType === "mouse") return;
    window.clearTimeout(hideTimer.current);
    setEnglish((v) => !v);
    hideTimer.current = window.setTimeout(() => setEnglish(false), SHOW_MS);
  };

  return (
    <span
      ref={anchor}
      className={cn("fr-hint", className)}
      data-english={english || undefined}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onClick={onClick}
    >
      <span lang="fr" className="fr-face fr-fr">
        {term.fr}
      </span>
      <span lang="en" className="fr-face fr-en" aria-hidden>
        {term.en}
      </span>
      <span className="sr-only" lang="en">
        {` (${term.en})`}
      </span>
    </span>
  );
}
