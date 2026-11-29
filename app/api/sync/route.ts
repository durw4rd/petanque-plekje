import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { countRows, syncAmsterdamData } from "@/lib/amsterdam/sync";
import { dataSources } from "@/flags";

/**
 * Pulls pétanque pitches and clubs from api.data.amsterdam.nl.
 * Called nightly by the Vercel Schedule in vercel.ts, or by hand with the secret.
 */
async function handle(request: Request) {
  const secret = process.env.SYNC_SECRET ?? process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const started = performance.now();
  try {
    const config = await dataSources();
    const summary = await syncAmsterdamData(db, config);
    revalidateTag("spots", "max");
    return NextResponse.json({ ok: true, summary, rows: await countRows(db), ms: Math.round(performance.now() - started) });
  } catch (error) {
    console.error("[sync] failed", error);
    return NextResponse.json({ ok: false, error: (error as Error).message }, { status: 502 });
  }
}

export const GET = handle;
export const POST = handle;
