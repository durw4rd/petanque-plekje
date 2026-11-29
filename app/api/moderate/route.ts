import { and, eq } from "drizzle-orm";
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { spotEdits, spotPhotos, spots } from "@/db/schema";
import { hasOwnerSecret } from "@/lib/cron-auth";

/**
 * Owner-only undo for what players add. Contributions go live straight away; this takes one back.
 *
 *   curl -X POST https://petanque-plekje.vercel.app/api/moderate \
 *     -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
 *     -d '{"action":"hide-photo","photoId":"…"}'
 *
 * Actions: hide-photo / show-photo {photoId}, hide-spot / show-spot {slug} (community pitches only),
 * restore-description {editId}: puts back the text from before that edit.
 * Every action is logged in spot_edits, and the pages that show it are expired at once.
 */
const body = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["hide-photo", "show-photo"]), photoId: z.uuid() }),
  z.object({ action: z.enum(["hide-spot", "show-spot"]), slug: z.string().min(1) }),
  z.object({ action: z.literal("restore-description"), editId: z.uuid() }),
]);

const expire = (...tags: string[]) => tags.forEach((t) => revalidateTag(t, { expire: 0 }));

export async function POST(request: Request) {
  if (!hasOwnerSecret(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Bad request" }, { status: 400 });
  const input = parsed.data;

  switch (input.action) {
    case "hide-photo":
    case "show-photo": {
      const status = input.action === "hide-photo" ? "hidden" : "published";
      const [row] = await db
        .update(spotPhotos)
        .set({ status })
        .from(spots)
        .where(and(eq(spotPhotos.id, input.photoId), eq(spots.id, spotPhotos.spotId)))
        .returning({ spotId: spotPhotos.spotId, slug: spots.slug });
      if (!row) return NextResponse.json({ error: "No such photo" }, { status: 404 });
      await db.insert(spotEdits).values({ spotId: row.spotId, kind: "moderation", after: { action: input.action, photoId: input.photoId } });
      expire(`spot-photos:${row.spotId}`, `spot:${row.slug}`, "spots");
      return NextResponse.json({ ok: true, ...row, status });
    }

    case "hide-spot":
    case "show-spot": {
      const isActive = input.action === "show-spot";
      const [row] = await db
        .update(spots)
        .set({ isActive })
        .where(and(eq(spots.slug, input.slug), eq(spots.source, "community")))
        .returning({ spotId: spots.id });
      if (!row) return NextResponse.json({ error: "No community pitch with that slug" }, { status: 404 });
      await db.insert(spotEdits).values({ spotId: row.spotId, kind: "moderation", after: { action: input.action } });
      expire("spots", `spot:${input.slug}`);
      return NextResponse.json({ ok: true, ...row, isActive });
    }

    case "restore-description": {
      const [edit] = await db
        .select({ spotId: spotEdits.spotId, before: spotEdits.before, slug: spots.slug })
        .from(spotEdits)
        .innerJoin(spots, eq(spots.id, spotEdits.spotId))
        .where(and(eq(spotEdits.id, input.editId), eq(spotEdits.kind, "description")));
      if (!edit) return NextResponse.json({ error: "No description edit with that id" }, { status: 404 });
      const restored = (edit.before as { description?: string | null } | null)?.description ?? null;
      await db.transaction(async (tx) => {
        // Lock the row and read the text inside the transaction, so the log records what was really replaced.
        const [current] = await tx.select({ description: spots.description }).from(spots).where(eq(spots.id, edit.spotId)).for("update");
        await tx
          .update(spots)
          .set({ description: restored, descriptionUpdatedBy: null, descriptionUpdatedAt: new Date() })
          .where(eq(spots.id, edit.spotId));
        await tx.insert(spotEdits).values({
          spotId: edit.spotId,
          kind: "moderation",
          before: { description: current?.description ?? null },
          after: { action: input.action, editId: input.editId, description: restored },
        });
      });
      expire(`spot-details:${edit.spotId}`, `spot:${edit.slug}`);
      return NextResponse.json({ ok: true, spotId: edit.spotId, description: restored });
    }
  }
}
