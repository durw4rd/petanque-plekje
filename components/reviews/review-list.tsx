import { RatingBoules } from "@/components/spots/rating-boules";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";
import type { Review } from "@/lib/data/reviews";
import { relativeDay } from "@/lib/format";

export function Avatar({ name, image, size = 36 }: { name: string; image?: string | null; size?: number }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />;
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-gracht-soft font-display font-semibold text-gracht"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      aria-hidden
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function ReviewList({ reviews, excludeUserId }: { reviews: Review[]; excludeUserId?: string }) {
  const shown = excludeUserId ? reviews.filter((r) => r.author.id !== excludeUserId) : reviews;
  if (shown.length === 0) {
    const onlyMine = reviews.length > 0;
    return (
      <p className="py-6 text-center font-display text-ink-2 italic">{onlyMine ? "No other reviews yet." : <Fr term={copy.spot.noReviews} />}</p>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {shown.map((r) => (
        <li key={r.id} className="flex gap-3 py-4">
          <Avatar name={r.author.name} image={r.author.image} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-medium">{r.author.name}</span>
              {r.author.username && <span className="text-sm text-ink-3">@{r.author.username}</span>}
              <span className="text-sm text-ink-3">· {relativeDay(r.updatedAt)}</span>
            </div>
            <RatingBoules value={r.rating} size="md" className="mt-1.5" />
            {r.comment && <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-ink">{r.comment}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}
