"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";

/** Five boules to tap for a rating; `readOnly` shows a rating as small dots. Used by reviews and the log flow. */
export function BoulePicker({ value, onChange, readOnly }: { value: number; onChange?: (n: number) => void; readOnly?: boolean }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div
      role={readOnly ? "img" : "radiogroup"}
      aria-label={readOnly ? copy.reviews.ratingLabel(value) : "Rating"}
      className="mt-2 flex gap-1.5"
      onMouseLeave={() => setHover(0)}
    >
      {[1, 2, 3, 4, 5].map((n) =>
        readOnly ? (
          <span key={n} className={cn("size-6 rounded-full", n <= value ? "bg-ink" : "border-2 border-ink/20")} />
        ) : (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={copy.reviews.ratingLabel(n)}
            onClick={() => onChange?.(n)}
            onMouseEnter={() => setHover(n)}
            className="flex size-11 items-center justify-center rounded-full"
          >
            <span
              className={cn(
                "size-8 rounded-full transition-all",
                n <= shown
                  ? "bg-[radial-gradient(circle_at_35%_30%,#eef1f4,#9aa3ad_55%,#6f7a86)] shadow-[0_2px_6px_rgb(31_42_68/0.3)]"
                  : "border-2 border-dashed border-ink/20",
                n <= shown && "scale-105",
              )}
            />
          </button>
        ),
      )}
    </div>
  );
}
