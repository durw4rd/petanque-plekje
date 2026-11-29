"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deletePhoto, deleteSession, untagMe } from "@/app/(main)/partie/actions";
import { CloseIcon } from "@/components/ui/icons";
import { copy } from "@/lib/copy";

export function OwnerActions({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <Link
        href={`/sessions/${sessionId}/modifier`}
        className="flex h-10 items-center rounded-full border border-ink/15 px-4 text-sm font-medium hover:border-ink/30"
      >
        {copy.session.edit}
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(copy.session.deleteConfirm)) return;
          start(async () => {
            const res = await deleteSession(sessionId);
            if (res.ok) {
              router.push("/carnet");
              router.refresh();
            } else alert(res.error);
          });
        }}
        className="h-10 rounded-full px-4 text-sm text-ink-3 hover:bg-paper-2 hover:text-terra"
      >
        {copy.session.delete}
      </button>
    </div>
  );
}

export function UntagButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await untagMe(sessionId);
          router.push("/carnet");
          router.refresh();
        })
      }
      className="h-10 rounded-full border border-ink/15 px-4 text-sm text-ink-2 hover:border-ink/30"
    >
      {copy.session.removeMe}
    </button>
  );
}

export function PhotoGrid({ photos, canDelete }: { photos: { id: string; width: number; height: number }[]; canDelete: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((p) => (
        <div key={p.id} className="relative overflow-hidden rounded-xl bg-paper-2">
          <a href={`/api/photos/${p.id}`} target="_blank" rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/photos/${p.id}`}
              alt=""
              width={p.width}
              height={p.height}
              loading="lazy"
              className="aspect-square w-full object-cover"
            />
          </a>
          {canDelete && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await deletePhoto(p.id);
                  router.refresh();
                })
              }
              className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-ink/70 text-paper"
              aria-label="Delete photo"
            >
              <CloseIcon className="size-4" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
