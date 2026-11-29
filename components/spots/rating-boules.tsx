import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";

/** Ratings drawn as boules (● ○) instead of stars. Half values round to the nearest boule. */
export function RatingBoules({
  value,
  size = "sm",
  className,
}: {
  value: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const filled = value == null ? 0 : Math.round(value);
  const dim = size === "lg" ? "size-5" : size === "md" ? "size-3.5" : "size-2.5";
  return (
    <span
      className={cn("inline-flex items-center gap-[3px]", className)}
      role="img"
      aria-label={value == null ? copy.spot.noGamesYet : copy.reviews.ratingLabel(Math.round(value * 10) / 10)}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <span
          key={i}
          className={cn(
            "rounded-full",
            dim,
            i <= filled ? "bg-ink" : "border border-ink/30 bg-transparent",
          )}
        />
      ))}
    </span>
  );
}
