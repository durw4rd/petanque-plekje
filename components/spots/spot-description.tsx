"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveDescription } from "@/app/(main)/spots/[slug]/actions";
import { Fr } from "@/components/ui/fr";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import { formatDate } from "@/lib/format";
import { DESCRIPTION_MAX } from "@/lib/validation";

type Props = {
  spotId: string;
  description: string | null;
  editedBy: string | null;
  editedAt: string | null;
  /** Signed in and contributions are on. */
  canEdit: boolean;
  signedIn: boolean;
  signInHref: string;
};

/** "About this pitch": what players wrote, editable by any signed-in player. */
export function SpotDescription({ spotId, description, editedBy, editedAt, canEdit, signedIn, signInHref }: Props) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  // Start from the text as it is now: a refresh may have brought in someone else's newer edit.
  const startEditing = () => {
    setText(description ?? "");
    setError(null);
    setEditing(true);
  };

  const save = () =>
    start(async () => {
      setError(null);
      const res = await saveDescription(spotId, text);
      if (!res?.ok) return setError(res?.error ?? "Couldn't save.");
      setEditing(false);
      router.refresh();
    });

  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-semibold">{copy.spot.about}</h2>
        {canEdit && !editing && description && (
          <button type="button" onClick={startEditing} className="text-sm font-medium text-terra hover:text-terra-dark">
            {copy.spot.editDescription}
          </button>
        )}
      </div>

      {editing ? (
        <div className="mt-3">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={5}
            maxLength={DESCRIPTION_MAX}
            autoFocus
            placeholder={copy.spot.descriptionPlaceholder}
            className="block w-full resize-y rounded-xl border border-line bg-card px-4 py-3 text-[16px] leading-relaxed placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className={cn("text-sm", error ? "text-terra" : "text-ink-3")} aria-live="polite">
              {error ?? `${text.length}/${DESCRIPTION_MAX} · public, with your name`}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setText(description ?? "");
                  setError(null);
                }}
                className="h-10 rounded-full px-4 text-sm text-ink-2 hover:bg-paper-2"
              >
                <Fr term={copy.log.back} />
              </button>
              <button
                type="button"
                onClick={save}
                disabled={saving}
                className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-paper disabled:opacity-40"
              >
                {saving ? copy.log.saving : <Fr term={copy.reviews.save} />}
              </button>
            </div>
          </div>
        </div>
      ) : description ? (
        <>
          <p className="mt-2 leading-relaxed whitespace-pre-line text-ink">{description}</p>
          {editedBy && editedAt && <p className="mt-2 text-xs text-ink-3">{copy.spot.editedBy(editedBy, formatDate(editedAt, true))}</p>}
        </>
      ) : (
        <p className="mt-2 text-ink-2">
          {copy.spot.noDescription}{" "}
          {canEdit ? (
            <button type="button" onClick={startEditing} className="font-medium text-terra hover:text-terra-dark">
              {copy.spot.writeDescription} →
            </button>
          ) : !signedIn ? (
            <Link href={signInHref} className="font-medium text-terra hover:text-terra-dark">
              {copy.spot.signInToDescribe} →
            </Link>
          ) : null}
        </p>
      )}
    </section>
  );
}
