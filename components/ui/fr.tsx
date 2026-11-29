"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { cn } from "@/lib/cn";
import type { Term } from "@/lib/copy";

/** Ancestors whose tap does something; inside them, a tap keeps doing it and a long press shows the English. */
const CONTROL = "a,button,[role=tab],label,summary";
const HOVER_MS = 280;
/** Grace period before a hovered bubble closes, so the pointer can cross the gap onto it. */
const LEAVE_MS = 250;
const HOLD_MS = 450;
const GAP = 8;

/** Only one bubble is open at a time: the open one, and who owns it. */
let current: { owner: object; close: () => void } | null = null;

/**
 * A French word with its English one tap away. Plain strings render as they are, so call sites
 * can pass any copy entry.
 *
 * - Mouse: hover shows the bubble. Keyboard: focusing the word or its button shows it.
 * - Touch, plain text: tap toggles it.
 * - Touch, inside a link or button: the tap still navigates or acts; press and hold shows the
 *   bubble instead and cancels that tap.
 * Screen readers get the English as hidden text next to the French, so buttons are named in both.
 * The bubble is a popover in the top layer, so cards with `overflow: hidden` don't clip it.
 */
export function Fr({ term, className }: { term: Term | string; className?: string }) {
  if (typeof term === "string") return <>{term}</>;
  return <Hint term={term} className={className} />;
}

function Hint({ term, className }: { term: Term; className?: string }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const control = useRef<HTMLElement | null>(null);
  const hoverTimer = useRef<number | undefined>(undefined);
  const leaveTimer = useRef<number | undefined>(undefined);
  const holdTimer = useRef<number | undefined>(undefined);
  const swallowClick = useRef(false);
  const pointerType = useRef<string>("mouse");
  const [open, setOpen] = useState(false);
  const [owner] = useState(() => ({}));

  const place = useCallback(() => {
    const a = anchor.current?.getBoundingClientRect();
    const b = bubble.current;
    if (!a || !b) return;
    const { width, height } = b.getBoundingClientRect();
    let top = a.top - height - GAP;
    if (top < GAP) top = a.bottom + GAP;
    const left = Math.min(Math.max(GAP, a.left + a.width / 2 - width / 2), window.innerWidth - width - GAP);
    b.style.top = `${Math.round(top)}px`;
    b.style.left = `${Math.round(left)}px`;
  }, []);

  const hide = useCallback(() => {
    window.clearTimeout(hoverTimer.current);
    window.clearTimeout(leaveTimer.current);
    const b = bubble.current;
    if (b?.matches(":popover-open")) b.hidePopover();
    setOpen(false);
    if (current?.owner === owner) current = null;
  }, [owner]);

  const show = useCallback(() => {
    const b = bubble.current;
    if (!b || b.matches(":popover-open")) return;
    if (current && current.owner !== owner) current.close();
    b.showPopover();
    place();
    setOpen(true);
    current = { owner, close: hide };
  }, [owner, hide, place]);

  // Find the enclosing control once, and give keyboard users the hint when it takes focus.
  useEffect(() => {
    const el = anchor.current;
    if (!el) return;
    const ctl = el.parentElement?.closest<HTMLElement>(CONTROL) ?? null;
    control.current = ctl;
    if (ctl) el.dataset.inControl = "";
    // Plain text joins the tab order so keyboard users can reveal it too.
    else el.tabIndex = 0;
    const target = ctl ?? el;
    const onFocus = () => target.matches(":focus-visible") && show();
    target.addEventListener("focus", onFocus);
    target.addEventListener("blur", hide);
    return () => {
      target.removeEventListener("focus", onFocus);
      target.removeEventListener("blur", hide);
      window.clearTimeout(hoverTimer.current);
      window.clearTimeout(leaveTimer.current);
      window.clearTimeout(holdTimer.current);
      if (current?.owner === owner) current = null;
    };
  }, [owner, show, hide]);

  // While open: close on Escape, a tap elsewhere, scrolling or resizing.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hide();
    const onDown = (e: Event) => !anchor.current?.contains(e.target as Node) && hide();
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown, true);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [open, hide]);

  // The bubble is a DOM child of the word, so moving onto it counts as entering the word again.
  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(leaveTimer.current);
    if (open) return;
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(show, HOVER_MS);
  };
  const onPointerLeave = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") return;
    window.clearTimeout(hoverTimer.current);
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(hide, LEAVE_MS);
  };
  const onPointerDown = (e: PointerEvent) => {
    pointerType.current = e.pointerType;
    swallowClick.current = false;
    if (e.pointerType === "mouse" || !control.current) return;
    window.clearTimeout(holdTimer.current);
    holdTimer.current = window.setTimeout(() => {
      swallowClick.current = true;
      show();
    }, HOLD_MS);
  };
  const cancelHold = () => window.clearTimeout(holdTimer.current);

  const onClick = (e: MouseEvent) => {
    if (bubble.current?.contains(e.target as Node)) {
      // A tap on the bubble closes it, and never reaches the link or button around the word.
      e.preventDefault();
      e.stopPropagation();
      hide();
      return;
    }
    if (swallowClick.current) {
      // The long press showed the English; don't also follow the link or press the button.
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (control.current || pointerType.current === "mouse") return;
    if (open) hide();
    else show();
  };

  return (
    <span
      ref={anchor}
      className={cn("fr-hint", className)}
      data-open={open || undefined}
      onPointerEnter={onPointerEnter}
      onPointerLeave={onPointerLeave}
      onPointerDown={onPointerDown}
      onPointerUp={cancelHold}
      onPointerCancel={cancelHold}
      onContextMenu={(e) => control.current && e.preventDefault()}
      onClick={onClick}
    >
      <span lang="fr" className="fr-term">
        {term.fr}
      </span>
      <span className="sr-only" lang="en">
        {` (${term.en})`}
      </span>
      <span ref={bubble} popover="manual" aria-hidden className="fr-bubble" lang="en">
        <span className="block font-medium">{term.en}</span>
        {term.note && <span className="mt-0.5 block text-[12px] leading-snug text-paper/75">{term.note}</span>}
      </span>
    </span>
  );
}
