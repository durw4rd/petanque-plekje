import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { count, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { playSessions, sessionPhotos } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { sessionSettings } from "@/flags";

/**
 * Issues short-lived tokens so the browser can upload a photo straight to the private Blob store
 * (function bodies are capped at 4.5 MB). Only the person who logged the session gets a token.
 * The photo is recorded afterwards by the `attachPhotos` server action.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const me = await getSessionUser();
        if (!me) throw new Error("Sign in first.");
        const { sessionId } = JSON.parse(clientPayload ?? "{}") as { sessionId?: string };
        if (!sessionId || !pathname.startsWith(`sessions/${sessionId}/`)) throw new Error("Bad upload path.");
        const [s] = await db
          .select({ createdBy: playSessions.createdBy })
          .from(playSessions)
          .where(eq(playSessions.id, sessionId));
        if (!s || s.createdBy !== me.id) throw new Error("Not your game.");
        const settings = await sessionSettings();
        const [{ n }] = await db
          .select({ n: count() })
          .from(sessionPhotos)
          .where(eq(sessionPhotos.sessionId, sessionId));
        if (n >= settings.maxPhotos) throw new Error(`At most ${settings.maxPhotos} photos per game.`);
        return {
          allowedContentTypes: ["image/webp", "image/jpeg", "image/png"],
          maximumSizeInBytes: settings.maxPhotoMB * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}
