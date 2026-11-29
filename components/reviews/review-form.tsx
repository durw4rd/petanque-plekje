"use client";

import { useActionState, useState, useTransition } from "react";
import { deleteReview, saveReview, type ActionState } from "@/app/(main)/spots/[slug]/actions";
import { cn } from "@/lib/cn";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";
import { REVIEW_MAX } from "@/lib/validation";

type Props = {
  spotId: string;
  existing: { rating: number; comment: string | null } | null;
};

/** Pick a rating by tapping boules, then say something about the gravel. */
export function ReviewForm({ spotId, existing }: Props) {
  const [editing, setEditing] = useState(!existing);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [state, action, pending] = useActionState<ActionState, FormData>(async (prev, fd) => {
    const res = await saveReview(prev, fd);
    if (res?.ok) setEditing(false);
    return res;
  }, null);
  const [deleting, startDelete] = useTransition();

  if (existing && !editing) {
    return (
      <div className="rounded-2xl border border-line bg-card p-4">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-medium tracking-[0.14em] text-terra uppercase">{copy.reviews.yours}</p>
          <div className="flex gap-1 text-sm">
            <button type="button" onClick={() => setEditing(true)} className="rounded-full px-3 py-1.5 font-medium hover:bg-paper-2">
              {copy.reviews.edit}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() =>
                startDelete(async () => {
                  await deleteReview(spotId);
                  setRating(0);
                  setComment("");
                  setEditing(true);
                })
              }
              className="rounded-full px-3 py-1.5 text-ink-3 hover:bg-paper-2 hover:text-terra"
            >
              {copy.reviews.delete}
            </button>
          </div>
        </div>
        <BoulePicker value={existing.rating} readOnly />
        {existing.comment && <p className="mt-2 text-[15px] whitespace-pre-line">{existing.comment}</p>}
      </div>
    );
  }

  return (
    <form action={action} className="rounded-2xl border border-line bg-card p-4">
      <input type="hidden" name="spotId" value={spotId} />
      <input type="hidden" name="rating" value={rating || ""} />
      <p className="text-[11px] font-medium tracking-[0.14em] text-terra uppercase">
        {existing ? copy.reviews.yours : copy.reviews.write}
      </p>
      <BoulePicker value={rating} onChange={setRating} />
      <label className="mt-3 block">
        <span className="sr-only">Comment</span>
        <textarea
          name="comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={REVIEW_MAX}
          rows={3}
          placeholder={copy.reviews.placeholder}
          className="block w-full resize-none rounded-xl border border-line bg-paper px-3 py-2.5 text-[15px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
        />
      </label>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className={cn("text-sm", state && !state.ok ? "text-terra" : "text-ink-3")} aria-live="polite">
          {state && !state.ok ? state.error : rating === 0 ? "Tap the boules to rate." : `${comment.length}/${REVIEW_MAX}`}
        </p>
        <div className="flex gap-2">
          {existing && (
            <button type="button" onClick={() => setEditing(false)} className="h-10 rounded-full px-4 text-sm text-ink-2 hover:bg-paper-2">
              <Fr term={copy.log.back} />
            </button>
          )}
          <button
            type="submit"
            disabled={pending || rating === 0}
            className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper transition-opacity disabled:opacity-40"
          >
            {pending ? copy.log.saving : <Fr term={copy.reviews.save} />}
          </button>
        </div>
      </div>
    </form>
  );
}

function BoulePicker({ value, onChange, readOnly }: { value: number; onChange?: (n: number) => void; readOnly?: boolean }) {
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
