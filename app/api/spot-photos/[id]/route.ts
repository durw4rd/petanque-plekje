import { get } from "@vercel/blob";
import { and, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { spotPhotos, spots } from "@/db/schema";

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Streams a pitch photo from the private Blob store while it's published and its pitch is
 * still shown. Hidden or deleted photos, and photos of a community pitch taken down by
 * moderation, are a 404. The shared cache is short so they're gone within minutes.
 */
export async function GET(_req: Request, { params }: RouteContext<"/api/spot-photos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();

  const [photo] = await db
    .select({ pathname: spotPhotos.blobPathname })
    .from(spotPhotos)
    .innerJoin(spots, eq(spots.id, spotPhotos.spotId))
    .where(
      and(
        eq(spotPhotos.id, id),
        eq(spotPhotos.status, "published"),
        or(eq(spots.isActive, true), eq(spots.source, "amsterdam")),
      ),
    );
  if (!photo) return notFound();

  const blob = await get(photo.pathname, { access: "private" });
  if (!blob || blob.statusCode !== 200) return notFound();

  return new Response(blob.stream, {
    headers: {
      "Content-Type": blob.blob.contentType ?? "image/webp",
      "Cache-Control": "public, max-age=300, s-maxage=600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
