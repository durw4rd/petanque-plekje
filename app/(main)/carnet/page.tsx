import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { GableLine } from "@/components/brand/gable-line";
import { LogoMark } from "@/components/brand/logo-mark";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { Avatar } from "@/components/reviews/review-list";
import { SessionCard } from "@/components/sessions/session-card";
import { Fr } from "@/components/ui/fr";
import { copy } from "@/lib/copy";
import { getCarnetSessions, type SessionView } from "@/lib/data/sessions";
import { formatMonth } from "@/lib/format";
import { getSessionUser, type SessionUser } from "@/lib/session";
import { carnetStats } from "@/lib/stats";

export const metadata: Metadata = { title: copy.carnet.title.en, robots: { index: false } };

export default function CarnetPage() {
  return (
    <div className="h-full overflow-y-auto">
      <div className="relative bg-paper-2/60">
        <GableLine className="h-28 md:h-32" />
      </div>
      <Suspense fallback={<div className="mx-auto mt-8 h-40 max-w-2xl rounded-2xl bg-paper-2" />}>
        <Carnet />
      </Suspense>
    </div>
  );
}

async function Carnet() {
  const user = await getSessionUser();
  if (!user) return <SignedOut />;
  const sessions = await getCarnetSessions(user.id);
  return <SignedIn user={user} sessions={sessions} />;
}

function SignedOut() {
  return (
    <div className="mx-auto max-w-md px-6 pt-10 pb-28 text-center">
      <LogoMark className="mx-auto h-16 w-auto" />
      <h1 className="mt-6 text-3xl font-semibold">
        <Fr term={copy.carnet.title} />
      </h1>
      <p className="mt-3 text-ink-2">{copy.carnet.signedOut}</p>
      <Link
        href="/sign-in?next=/carnet"
        className="mt-8 inline-flex h-12 items-center rounded-full bg-terra px-8 font-semibold text-paper hover:bg-terra-dark"
      >
        <Fr term={copy.auth.signIn} />
      </Link>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card px-4 py-3">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="numerals mt-0.5 text-2xl font-semibold">{value}</dd>
      {sub && <dd className="text-xs text-ink-3">{sub}</dd>}
    </div>
  );
}

function SignedIn({ user, sessions }: { user: SessionUser; sessions: SessionView[] }) {
  const stats = carnetStats(sessions, user.id);
  const byMonth = new Map<string, SessionView[]>();
  for (const s of sessions) {
    const key = formatMonth(s.playedAt);
    byMonth.set(key, [...(byMonth.get(key) ?? []), s]);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-8 md:pb-12">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={user.name} image={user.image} size={44} />
          <div className="min-w-0">
            <h1 className="text-[1.7rem] leading-tight font-semibold">
              <Fr term={copy.carnet.title} />
            </h1>
            <p className="truncate text-sm text-ink-3">
              {user.name}
              {user.username && ` · @${user.username}`}
            </p>
          </div>
        </div>
        <SignOutButton />
      </header>

      {sessions.length === 0 ? (
        <div className="mt-12 text-center">
          <p className="font-display text-2xl text-ink-2 italic">
            <Fr term={copy.carnet.empty} />
          </p>
          <p className="mt-2 text-sm text-ink-3">
            {copy.carnet.emptyHelp} <Fr term={copy.letsPlay} />
          </p>
          <Link
            href="/partie/nouvelle"
            className="mt-6 inline-flex h-12 items-center rounded-full bg-terra px-6 font-semibold text-paper hover:bg-terra-dark"
          >
            <Fr term={copy.log.title} />
          </Link>
        </div>
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
            <Stat label={copy.carnet.stats.games} value={String(stats.games)} sub={stats.sessions === 1 ? "1 session" : `${stats.sessions} sessions`} />
            <Stat label={copy.carnet.stats.winRate} value={stats.winRate == null ? "–" : `${stats.winRate}%`} sub={`${stats.wins}–${stats.losses}`} />
            <Stat
              label={copy.carnet.stats.streak}
              value={stats.streak === 0 ? "–" : `${Math.abs(stats.streak)}`}
              sub={stats.streak === 0 ? undefined : `${stats.streak > 0 ? (stats.streak === 1 ? "win" : "wins") : Math.abs(stats.streak) === 1 ? "loss" : "losses"} in a row`}
            />
            <Stat label={copy.carnet.stats.fannies} value={String(stats.fanniesGiven)} sub={stats.fanniesTaken ? `${stats.fanniesTaken} taken` : "given"} />
          </dl>
          <dl className="mt-2 grid gap-2 sm:grid-cols-2">
            {stats.favouriteSpot && (
              <Link href={`/spots/${stats.favouriteSpot.slug}`} className="rounded-2xl border border-line bg-card px-4 py-3 hover:border-ink/25">
                <dt className="text-xs text-ink-3">{copy.carnet.stats.favouriteSpot}</dt>
                <dd className="mt-0.5 truncate font-medium">{stats.favouriteSpot.name}</dd>
                <dd className="text-xs text-ink-3">{stats.favouriteSpot.count}× played</dd>
              </Link>
            )}
            {stats.bestPartner && (
              <div className="rounded-2xl border border-line bg-card px-4 py-3">
                <dt className="text-xs text-ink-3">{copy.carnet.stats.bestPartner}</dt>
                <dd className="mt-0.5 truncate font-medium">{stats.bestPartner.name}</dd>
                <dd className="text-xs text-ink-3">
                  {stats.bestPartner.wins === 1 ? "1 win" : `${stats.bestPartner.wins} wins`} in{" "}
                  {stats.bestPartner.games === 1 ? "1 game" : `${stats.bestPartner.games} games`} together
                </dd>
              </div>
            )}
          </dl>

          {[...byMonth.entries()].map(([month, list]) => (
            <section key={month} className="mt-8">
              <h2 className="mb-3 text-[11px] font-medium tracking-[0.16em] text-ink-3 uppercase">{month}</h2>
              <ul className="flex flex-col gap-2.5">
                {list.map((s) => (
                  <li key={s.id}>
                    <SessionCard session={s} viewerId={user.id} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
