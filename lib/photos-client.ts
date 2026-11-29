"use client";

import { upload } from "@vercel/blob/client";
import type { UploadedPhoto } from "@/app/(main)/partie/actions";
import { spotPhotoPrefix } from "@/lib/validation";

export type PreparedPhoto = { blob: Blob; width: number; height: number; previewUrl: string };

/** Shrinks a photo to at most `max` px on its long side and re-encodes it as WebP. EXIF orientation is applied. */
export async function preparePhoto(file: File, max = 2048, quality = 0.82): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas not available");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode photo"))), "image/webp", quality),
  );
  return { blob, width, height, previewUrl: URL.createObjectURL(blob) };
}

/** Uploads straight to the private Blob store with a token from /api/photos/upload. */
export async function uploadSessionPhoto(sessionId: string, photo: PreparedPhoto): Promise<UploadedPhoto> {
  const result = await upload(`sessions/${sessionId}/photo.webp`, photo.blob, {
    access: "private",
    handleUploadUrl: "/api/photos/upload",
    clientPayload: JSON.stringify({ sessionId }),
    contentType: "image/webp",
  });
  return { pathname: result.pathname, width: photo.width, height: photo.height };
}

/** Uploads a public pitch photo to the private Blob store with a token from /api/spot-photos/upload. */
export async function uploadSpotPhoto(spotId: string, userId: string, photo: PreparedPhoto): Promise<UploadedPhoto> {
  const result = await upload(`${spotPhotoPrefix(spotId, userId)}photo.webp`, photo.blob, {
    access: "private",
    handleUploadUrl: "/api/spot-photos/upload",
    clientPayload: JSON.stringify({ spotId }),
    contentType: "image/webp",
  });
  return { pathname: result.pathname, width: photo.width, height: photo.height };
}
