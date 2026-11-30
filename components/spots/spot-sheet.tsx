"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Fr } from "@/components/ui/fr";
import { BikeIcon, ChevronRight, CloseIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import type { SpotSummary } from "@/lib/data/spots";
import { relativeDay, surfaceLabel } from "@/lib/format";
import { bikeMinutes, directionsUrl, formatDistance } from "@/lib/geo";
import { RatingBoules } from "./rating-boules";

type Props = {
  spot: SpotSummary | null;
  distance: number | null;
  loggingEnabled: boolean;
  /** The viewer logged or was tagged in a game here (private ones count too). */
  played: boolean;
  onClose: () => void;
};

/**
 * The spot card. Mobile: a bottom sheet resting on the tab bar that you can drag down to close.
 * Desktop: a floating card in the top-left corner of the map.
 */
export function SpotSheet({ spot, distance, loggingEnabled, played, onClose }: Props) {
  // Keep the last spot rendered while the sheet slides out (state adjusted during render, not in an effect).
  const [shown, setShown] = useState<SpotSummary | null>(spot);
  if (spot && spot !== shown) setShown(spot);
  const [dragY, setDragY] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const onPointerDown = (e: ReactPointerEvent) => {
    start.current = e.clientY;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (start.current == null) return;
    setDragY(Math.max(0, e.clientY - start.current));
  };
  const onPointerUp = () => {
    if (dragY > 70) onClose();
    start.current = null;
    setDragY(0);
  };

  const s = shown;
  const open = Boolean(spot);
  const place = s ? [s.buurt, s.stadsdeel].filter(Boolean).join(" · ") : "";

  return (
    <section
      aria-label={s?.name}
      aria-hidden={!open}
      inert={!open}
      className={cn(
        "absolute inset-x-0 bottom-0 z-20 px-2 pb-2",
        "md:inset-x-auto md:top-4 md:bottom-auto md:left-4 md:w-[380px] md:p-0",
        "transition-[transform,opacity] duration-300 ease-[var(--ease-out-soft)]",
        open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-[110%] opacity-0 md:translate-y-2",
      )}
      style={dragY ? { transform: `translateY(${dragY}px)`, transition: "none" } : undefined}
    >
      {s && (
        <div className="overflow-hidden rounded-[1.5rem] border border-line bg-card shadow-sheet">
          <div
            className="flex cursor-grab touch-none justify-center pt-2.5 pb-1 md:hidden"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
          >
            <span className="h-1 w-10 rounded-full bg-line" />
          </div>
          <div className="px-5 pt-2 pb-5 md:pt-5">
            <div className="flex items-start justify-between gap-3">
              {s.coverPhotoId && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/spot-photos/${s.coverPhotoId}`}
                  alt=""
                  className="size-16 shrink-0 rounded-xl object-cover"
                  loading="lazy"
                />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-medium tracking-[0.14em] text-terra uppercase">
                  {s.source === "community" ? copy.spot.community : s.kind === "sportpark" ? copy.spot.sportpark : copy.spot.public}
                  {s.pitchCount > 1 && ` · ${copy.spot.pitches(s.pitchCount)}`}
                </p>
                <h2 className="mt-1 text-[1.6rem] leading-tight font-semibold text-balance">{s.name}</h2>
                {place && <p className="mt-0.5 truncate text-sm text-ink-2">{place}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="-mr-2 -mt-1 flex size-10 shrink-0 items-center justify-center rounded-full text-ink-3 hover:bg-paper-2 hover:text-ink"
                aria-label="Close"
              >
                <CloseIcon className="size-5" />
              </button>
            </div>

            <dl className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
              {distance != null && (
                <div className="flex items-center gap-1.5">
                  <BikeIcon className="size-4 text-ink-3" />
                  <dt className="sr-only">Distance</dt>
                  <dd>
                    <span className="font-medium">{formatDistance(distance)}</span>
                    <span className="text-ink-3"> · {bikeMinutes(distance)} min</span>
                  </dd>
                </div>
              )}
              <div className="flex items-center gap-2">
                <dt className="sr-only">Rating</dt>
                <dd className="flex items-center gap-2">
                  <RatingBoules value={s.avgRating} />
                  <span className="text-ink-3">
                    <Fr term={s.reviewCount ? copy.reviews.count(s.reviewCount) : copy.spot.noReviews} />
                  </span>
                </dd>
              </div>
              {s.surface && (
                <div>
                  <dt className="sr-only">{copy.spot.surface}</dt>
                  <dd className="rounded-full bg-paper-2 px-2.5 py-0.5 text-xs text-ink-2">{surfaceLabel(s.surface)}</dd>
                </div>
              )}
            </dl>

            <p className="mt-3 text-sm text-ink-2">
              {s.lastPlayedAt ? (
                <>
                  {copy.spot.lastGame}: <span className="text-ink">{relativeDay(s.lastPlayedAt)}</span>
                </>
              ) : played ? (
                copy.spot.youPlayedHere
              ) : (
                copy.spot.noGamesYet
              )}
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2">
              {loggingEnabled ? (
                <Link
                  href={`/partie/nouvelle?spot=${s.slug}`}
                  className="flex h-12 items-center justify-center rounded-full bg-terra font-semibold text-paper transition-colors hover:bg-terra-dark active:scale-[0.98]"
                >
                  <Fr term={copy.spot.playHere} />
                </Link>
              ) : null}
              <a
                href={directionsUrl(s)}
                target="_blank"
                rel="noopener"
                className={cn(
                  "flex h-12 items-center justify-center rounded-full border border-ink/15 font-medium text-ink hover:border-ink/30",
                  !loggingEnabled && "col-span-1",
                )}
              >
                <Fr term={copy.spot.directions} />
              </a>
            </div>
            <Link
              href={`/spots/${s.slug}`}
              prefetch
              className="mt-3 flex items-center justify-center gap-1 py-2 text-sm font-medium text-ink-2 hover:text-ink"
            >
              <Fr term={copy.spot.details} /> <ChevronRight className="size-4" />
            </Link>
          </div>
        </div>
      )}
    </section>
  );
}
