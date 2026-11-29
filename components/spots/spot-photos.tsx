"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { attachSpotPhotos } from "@/app/(main)/spots/[slug]/actions";
import { PhotoGrid, type GridPhoto } from "@/components/photos/photo-grid";
import { CameraIcon } from "@/components/ui/icons";
import { copy } from "@/lib/copy";
import { preparePhoto, uploadSpotPhoto } from "@/lib/photos-client";

type Props = {
  spotId: string;
  /** The signed-in viewer, whose own folder uploads go to. */
  viewerId: string | null;
  photos: GridPhoto[];
  /** Photos this viewer added, which they may delete. */
  mine: string[];
  /** How many more this viewer may add here; 0 hides the button. */
  room: number;
  canAdd: boolean;
  signedIn: boolean;
  signInHref: string;
};

/** Public photos of a pitch, and the button to add some. Photos are shrunk and stripped of EXIF in the browser. */
export function SpotPhotos({ spotId, viewerId, photos, mine, room, canAdd, signedIn, signInHref }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onFiles = async (files: FileList | null) => {
    if (!files?.length || !viewerId) return;
    setError(null);
    const picked = Array.from(files).slice(0, room);
    const uploaded = [];
    for (const [i, file] of picked.entries()) {
      setProgress(`Uploading photo ${i + 1} of ${picked.length}…`);
      try {
        const prepared = await preparePhoto(file);
        try {
          uploaded.push(await uploadSpotPhoto(spotId, viewerId, prepared));
        } finally {
          // The preview URL isn't shown here; free the image it holds.
          URL.revokeObjectURL(prepared.previewUrl);
        }
      } catch (e) {
        setError(`A photo didn't upload: ${(e as Error).message}`);
      }
    }
    if (uploaded.length) {
      setProgress("Saving…");
      const res = await attachSpotPhotos(spotId, uploaded);
      if (res?.error) setError(res.error);
      router.refresh();
    }
    setProgress(null);
    if (input.current) input.current.value = "";
  };

  return (
    <section>
      <h2 className="text-xl font-semibold">{copy.spot.photos}</h2>
      {photos.length > 0 ? (
        <div className="mt-3">
          <PhotoGrid photos={photos} kind="spot" deletable={mine} />
        </div>
      ) : (
        <p className="mt-2 text-ink-2">{copy.spot.noPhotos}</p>
      )}

      {canAdd && viewerId && room > 0 ? (
        <div className="mt-3">
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={progress != null}
            className="flex h-11 items-center gap-2 rounded-full border border-dashed border-ink/30 px-4 text-sm font-medium text-ink-2 hover:border-ink/50 disabled:opacity-60"
          >
            <CameraIcon className="size-5" />
            {progress ?? copy.spot.addPhotos}
          </button>
          <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => onFiles(e.target.files)} />
          <p className="mt-1.5 text-xs text-ink-3">{copy.spot.photosHelp}</p>
        </div>
      ) : !signedIn ? (
        <Link href={signInHref} className="mt-2 inline-block text-sm font-medium text-terra hover:text-terra-dark">
          {copy.spot.signInToAddPhotos} →
        </Link>
      ) : null}
      {error && (
        <p className="mt-2 text-sm text-terra" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
