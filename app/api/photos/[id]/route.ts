import { get } from "@vercel/blob";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { playSessions, sessionPhotos } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

const notFound = () => new Response("Not found", { status: 404 });

/**
 * Streams a session photo from the private Blob store. Public sessions' photos are visible to all;
 * private ones only to the logger and tagged players. Anything else is a 404, not a 403.
 */
export async function GET(_req: Request, { params }: RouteContext<"/api/photos/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();

  const [photo] = await db
    .select({
      pathname: sessionPhotos.blobPathname,
      sessionId: sessionPhotos.sessionId,
      visibility: playSessions.visibility,
      createdBy: playSessions.createdBy,
    })
    .from(sessionPhotos)
    .innerJoin(playSessions, eq(playSessions.id, sessionPhotos.sessionId))
    .where(eq(sessionPhotos.id, id));
  if (!photo) return notFound();

  if (photo.visibility === "private") {
    const me = await getSessionUser();
    if (!me) return notFound();
    if (me.id !== photo.createdBy) {
      const { rows } = await db.execute(sql`
        select 1 from game_players gp
        join players p on p.id = gp.player_id
        join games g on g.id = gp.game_id
        where g.session_id = ${photo.sessionId} and p.linked_user_id = ${me.id}
        limit 1`);
      if (rows.length === 0) return notFound();
    }
  }

  const blob = await get(photo.pathname, { access: "private" });
  if (!blob || blob.statusCode !== 200) return notFound();

  return new Response(blob.stream, {
    headers: {
      "Content-Type": blob.blob.contentType ?? "image/webp",
      // Short shared caching for public games, so a game switched to private disappears quickly.
      "Cache-Control":
        photo.visibility === "public" ? "public, max-age=300, s-maxage=3600" : "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
