import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CrossDivider } from "@/components/brand/gable-line";
import { Formats, GameRow } from "@/components/sessions/session-card";
import { PhotoGrid } from "@/components/photos/photo-grid";
import { OwnerActions, UntagButton } from "@/components/sessions/session-actions";
import { Fr } from "@/components/ui/fr";
import { ChevronLeft, LockIcon } from "@/components/ui/icons";
import { copy } from "@/lib/copy";
import { getSessionForViewer } from "@/lib/data/sessions";
import { formatDate, formatTime } from "@/lib/format";
import { getSessionUser } from "@/lib/session";

export const metadata: Metadata = { title: "Game", robots: { index: false } };

export default function SessionPage({ params }: PageProps<"/sessions/[id]">) {
  return (
    <div className="h-full overflow-y-auto">
      <Suspense fallback={<div className="mx-auto mt-10 h-40 max-w-xl rounded-2xl bg-paper-2" />}>
        <SessionDetail params={params} />
      </Suspense>
    </div>
  );
}

async function SessionDetail({ params }: Pick<PageProps<"/sessions/[id]">, "params">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const user = await getSessionUser();
  const access = await getSessionForViewer(id, user?.id ?? null);
  if (!access) notFound();
  const { session: s, canEdit, isTagged } = access;

  return (
    <article className="mx-auto max-w-xl px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8">
      <Link href={user ? "/carnet" : `/spots/${s.spot.slug}#parties`} className="-ml-2 inline-flex h-10 items-center gap-1 rounded-full pr-3 pl-1 text-sm font-medium hover:bg-paper-2">
        <ChevronLeft className="size-5" /> {user ? <Fr term={copy.nav.carnet} /> : s.spot.name}
      </Link>

      <header className="mt-3">
        <p className="text-[11px] font-medium tracking-[0.14em] text-terra uppercase">
          <Formats games={s.games} />
        </p>
        <h1 className="mt-1 text-[2rem] leading-tight font-semibold">
          <Link href={`/spots/${s.spot.slug}`} className="hover:underline hover:decoration-terra/40 hover:underline-offset-4">
            {s.spot.name}
          </Link>
        </h1>
        <p className="mt-1 text-ink-2">
          {formatDate(s.playedAt, true)} · {formatTime(s.playedAt)}
          {s.spot.buurt && ` · ${s.spot.buurt}`}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-3">
          <span>Logged by {s.createdBy.username ? `@${s.createdBy.username}` : s.createdBy.name}</span>
          {s.visibility === "private" && (
            <span className="flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-xs text-ink-2">
              <LockIcon className="size-3.5" /> <Fr term={copy.session.private} />
            </span>
          )}
        </div>
      </header>

      <section className="mt-6 rounded-2xl border border-line bg-card px-4 py-2">
        <div className="divide-y divide-line/70">
          {s.games.map((g) => (
            <div key={g.id}>
              {s.games.length > 1 && (
                <p className="pt-3 text-xs text-ink-3">
                  <Fr term={copy.log.game(g.seq)} />
                </p>
              )}
              <GameRow game={g} viewerId={user?.id} />
            </div>
          ))}
        </div>
      </section>

      {s.comment && (
        <blockquote className="mt-5 border-l-2 border-terra/40 pl-4 font-display text-lg leading-relaxed whitespace-pre-line text-ink italic">
          {s.comment}
        </blockquote>
      )}

      {s.photos.length > 0 && (
        <section className="mt-6">
          <PhotoGrid photos={s.photos} kind="session" deletable={canEdit ? s.photos.map((p) => p.id) : []} />
        </section>
      )}

      {(canEdit || isTagged) && (
        <>
          <CrossDivider className="mt-10" />
          <div className="mt-6 flex justify-center">
            {canEdit ? <OwnerActions sessionId={s.id} /> : <UntagButton sessionId={s.id} />}
          </div>
        </>
      )}
    </article>
  );
}
