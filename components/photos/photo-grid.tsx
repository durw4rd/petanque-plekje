"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { deletePhoto } from "@/app/(main)/partie/actions";
import { deleteSpotPhoto } from "@/app/(main)/spots/[slug]/actions";
import { CloseIcon } from "@/components/ui/icons";

export type GridPhoto = { id: string; width: number; height: number; caption?: string };

const SOURCES = {
  session: { base: "/api/photos", remove: deletePhoto },
  spot: { base: "/api/spot-photos", remove: deleteSpotPhoto },
} as const;

/**
 * Square photo tiles that open the full photo. Game photos and pitch photos share it; `kind`
 * picks the route that serves them and the action that deletes them. `deletable` lists the
 * photos this viewer may remove.
 */
export function PhotoGrid({ photos, kind, deletable = [] }: { photos: GridPhoto[]; kind: keyof typeof SOURCES; deletable?: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const { base, remove } = SOURCES[kind];
  const canDelete = new Set(deletable);
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((p) => (
        <figure key={p.id} className="relative overflow-hidden rounded-xl bg-paper-2">
          <a href={`${base}/${p.id}`} target="_blank" rel="noopener">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`${base}/${p.id}`}
              alt={p.caption ?? ""}
              width={p.width}
              height={p.height}
              loading="lazy"
              className="aspect-square w-full object-cover"
            />
          </a>
          {p.caption && (
            <figcaption className="pointer-events-none absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-ink/60 to-transparent px-2 pt-5 pb-1.5 text-[11px] text-paper">
              {p.caption}
            </figcaption>
          )}
          {canDelete.has(p.id) && (
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  await remove(p.id);
                  router.refresh();
                })
              }
              className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-ink/70 text-paper"
              aria-label="Delete photo"
            >
              <CloseIcon className="size-4" />
            </button>
          )}
        </figure>
      ))}
    </div>
  );
}
