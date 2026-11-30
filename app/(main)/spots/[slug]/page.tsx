import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CrossDivider } from "@/components/brand/gable-line";
import { ReviewForm } from "@/components/reviews/review-form";
import { ReviewList } from "@/components/reviews/review-list";
import { SessionCard } from "@/components/sessions/session-card";
import { RatingBoules } from "@/components/spots/rating-boules";
import { SpotDescription } from "@/components/spots/spot-description";
import { SpotPhotos } from "@/components/spots/spot-photos";
import { DistanceChip, ShareButton, SpotMiniMap, SpotTabs, TabCount } from "@/components/spots/spot-client-bits";
import { Fr } from "@/components/ui/fr";
import { ChevronLeft } from "@/components/ui/icons";
import { copy } from "@/lib/copy";
import { getReviews } from "@/lib/data/reviews";
import { getCarnetSessions, getSpotSessions, type SessionView } from "@/lib/data/sessions";
import {
  getSpotBySlug,
  getSpotDetails,
  getSpotPhotoCounts,
  getSpotPhotos,
  getSpots,
  getSpotSlugs,
  type SpotSummary,
} from "@/lib/data/spots";
import { surfaceLabel } from "@/lib/format";
import { directionsUrl, haversine } from "@/lib/geo";
import { getSessionUser } from "@/lib/session";
import { SPOT_PHOTOS_MAX, SPOT_PHOTOS_PER_USER } from "@/lib/validation";
import { contributionsEnabled, mapStyleFlag, reviewsEnabled, sessionLoggingEnabled } from "@/flags";

export async function generateStaticParams() {
  const slugs = await getSpotSlugs();
  return slugs.map((slug) => ({ slug }));
}

/**
 * A community pitch taken down by moderation is gone, games or not. City pitches that left the
 * city's data stay reachable, so old links and their games keep working.
 */
const isHidden = (spot: SpotSummary) => !spot.isActive && spot.source === "community";

export async function generateMetadata({ params }: PageProps<"/spots/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const spot = await getSpotBySlug(slug);
  if (!spot || isHidden(spot)) return {};
  const place = [spot.buurt, spot.stadsdeel].filter(Boolean).join(", ");
  return {
    title: spot.name,
    description: `Pétanque in ${place || "Amsterdam"}: ${copy.spot.pitches(spot.pitchCount)}${spot.surface ? `, ${surfaceLabel(spot.surface)?.toLowerCase()}` : ""}. Reviews and recent games on Plekje.`,
  };
}

export default function SpotPage({ params }: PageProps<"/spots/[slug]">) {
  return (
    <div className="h-full overflow-y-auto">
      <Suspense fallback={<SpotSkeleton />}>
        <SpotContent params={params} />
      </Suspense>
    </div>
  );
}

async function SpotContent({ params }: Pick<PageProps<"/spots/[slug]">, "params">) {
  const { slug } = await params;
  const spot = await getSpotBySlug(slug);
  if (!spot || isHidden(spot)) notFound();
  const all = await getSpots();
  const neighbours = all
    .filter((s) => s.id !== spot.id)
    .map((s) => ({ s, d: haversine(spot, s) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 3);

  const place = [spot.buurt, spot.wijk !== spot.buurt ? spot.wijk : null, spot.stadsdeel].filter(Boolean).join(" · ");

  return (
    <>
      <div className="relative h-56 md:h-72">
        <Suspense fallback={<div className="h-full bg-paper-2" />}>
          <MiniMap spot={spot} neighbours={neighbours.map((n) => n.s)} />
        </Suspense>
        <Link
          href="/liste"
          className="safe-top absolute top-3 left-3 z-10 flex h-10 items-center gap-1 rounded-full bg-paper/90 pr-4 pl-2 text-sm font-medium shadow-float backdrop-blur"
        >
          <ChevronLeft className="size-5" /> <Fr term={copy.nav.list} />
        </Link>
      </div>

      <article className="mx-auto max-w-2xl px-4 pb-10 md:px-8 md:pb-12">
        <header className="pt-5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-terra uppercase">
            {spot.source === "community" ? copy.spot.community : spot.kind === "sportpark" ? copy.spot.sportpark : copy.spot.public} ·{" "}
            {copy.spot.pitches(spot.pitchCount)}
          </p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h1 className="text-[2.1rem] leading-[1.05] font-semibold text-balance">{spot.name}</h1>
              {place && <p className="mt-1.5 text-ink-2">{place}</p>}
            </div>
            <ShareButton title={`${spot.name} · Plekje`} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="flex items-center gap-2 text-sm">
              <RatingBoules value={spot.avgRating} size="md" />
              {spot.reviewCount ? (
                <span className="text-ink-3">
                  {spot.avgRating != null ? `${String(spot.avgRating).replace(".", ",")} · ` : ""}
                  <Fr term={copy.reviews.count(spot.reviewCount)} /> ·{" "}
                  <a href="#avis" className="font-medium text-terra hover:text-terra-dark">
                    {copy.spot.rateIt}
                  </a>
                </span>
              ) : (
                <a href="#avis" className="font-medium text-terra hover:text-terra-dark">
                  {copy.spot.firstToRate}
                </a>
              )}
            </span>
            <DistanceChip to={spot} />
          </div>
        </header>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <Suspense fallback={<span className="h-12 rounded-full bg-paper-2" />}>
            <PlayHere slug={spot.slug} />
          </Suspense>
          <a
            href={directionsUrl(spot)}
            target="_blank"
            rel="noopener"
            // Fills the row on its own when "Play here" is off (logging paused).
            className="flex h-12 items-center justify-center rounded-full border border-ink/15 font-medium only:col-span-2 hover:border-ink/30"
          >
            <Fr term={copy.spot.directions} />
          </a>
        </div>

        <div className="mt-7">
          <SpotTabs
            tabs={[
              { id: "infos", label: copy.spot.tabs.info, content: <InfoPanel spot={spot} neighbours={neighbours} /> },
              {
                id: "avis",
                label: copy.spot.tabs.reviews,
                count: spot.reviewCount,
                content: (
                  <Suspense fallback={<PanelSkeleton />}>
                    <ReviewsPanel spot={spot} />
                  </Suspense>
                ),
              },
              {
                id: "parties",
                label: copy.spot.tabs.games,
                count: (
                  <Suspense fallback={<TabCount n={spot.publicSessionCount} />}>
                    <GamesCount spot={spot} />
                  </Suspense>
                ),
                content: (
                  <Suspense fallback={<PanelSkeleton />}>
                    <GamesPanel spot={spot} />
                  </Suspense>
                ),
              },
            ]}
          />
        </div>
      </article>
    </>
  );
}

function SpotSkeleton() {
  return (
    <div aria-busy>
      <div className="h-56 bg-paper-2 md:h-72" />
      <div className="mx-auto max-w-2xl px-4 pt-5 md:px-8">
        <div className="h-3 w-32 rounded bg-paper-2" />
        <div className="mt-3 h-9 w-56 rounded-lg bg-paper-2" />
        <div className="mt-3 h-4 w-44 rounded bg-paper-2" />
        <div className="mt-6 grid grid-cols-2 gap-2">
          <div className="h-12 rounded-full bg-paper-2" />
          <div className="h-12 rounded-full bg-paper-2" />
        </div>
      </div>
    </div>
  );
}

async function MiniMap({ spot, neighbours }: { spot: SpotSummary; neighbours: SpotSummary[] }) {
  const styleKey = await mapStyleFlag();
  return <SpotMiniMap spot={spot} neighbours={neighbours} styleKey={styleKey} />;
}

async function PlayHere({ slug }: { slug: string }) {
  if (!(await sessionLoggingEnabled())) return null;
  return (
    <Link
      href={`/partie/nouvelle?spot=${slug}`}
      className="flex h-12 items-center justify-center rounded-full bg-terra font-semibold text-paper hover:bg-terra-dark"
    >
      <Fr term={copy.spot.playHere} />
    </Link>
  );
}

function InfoPanel({ spot, neighbours }: { spot: SpotSummary; neighbours: { s: SpotSummary; d: number }[] }) {
  const facts = [
    [copy.spot.pitches(spot.pitchCount).replace(/^\d+ /, "").replace(/^./, (c) => c.toUpperCase()), String(spot.pitchCount)],
    spot.surface ? [copy.spot.surface, surfaceLabel(spot.surface)] : null,
    spot.areaM2 ? [copy.spot.area, `${spot.areaM2} m²`] : null,
    spot.yearBuilt ? [copy.spot.built, String(spot.yearBuilt)] : null,
    spot.buurt ? ["Buurt", spot.buurt] : null,
    spot.stadsdeel ? ["Stadsdeel", spot.stadsdeel] : null,
  ].filter(Boolean) as [string, string][];
  return (
    <div>
      <Suspense fallback={<PanelSkeleton />}>
        <Contributions spot={spot} />
      </Suspense>
      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line">
        {facts.map(([k, v], i) => (
          <div key={k} className={`bg-card px-4 py-3 ${i === facts.length - 1 && facts.length % 2 ? "col-span-2" : ""}`}>
            <dt className="text-xs text-ink-3">{k}</dt>
            <dd className="mt-0.5 font-medium">{v}</dd>
          </div>
        ))}
      </dl>
      <Suspense fallback={<p className="mt-3 h-4 text-xs text-ink-3" />}>
        <SourceLine spot={spot} />
      </Suspense>

      {neighbours.length > 0 && (
        <section className="mt-8">
          <CrossDivider />
          <h2 className="mt-6 text-xl font-semibold">{copy.spot.nearby}</h2>
          <ul className="mt-3 flex flex-col gap-2">
            {neighbours.map(({ s, d }) => (
              <li key={s.id}>
                <Link
                  href={`/spots/${s.slug}`}
                  className="flex items-center justify-between rounded-xl border border-line bg-card px-4 py-3 hover:border-ink/25"
                >
                  <span>
                    <span className="block font-medium">{s.name}</span>
                    <span className="text-sm text-ink-3">{s.buurt}</span>
                  </span>
                  <span className="text-sm text-ink-2">{d < 1000 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace(".", ",")} km`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** What players wrote and photographed. Anyone signed in can add to it while `contributions-enabled` is on. */
async function Contributions({ spot }: { spot: SpotSummary }) {
  const [details, photos, user, enabled] = await Promise.all([
    getSpotDetails(spot.id),
    getSpotPhotos(spot.id),
    getSessionUser(),
    contributionsEnabled(),
  ]);
  const counts = await getSpotPhotoCounts(spot.id, user?.id ?? null);
  const signInHref = `/sign-in?next=/spots/${spot.slug}`;
  const canEdit = Boolean(user) && enabled && spot.isActive;
  const mine = user ? photos.filter((p) => p.userId === user.id).map((p) => p.id) : [];
  const room = Math.max(0, Math.min(SPOT_PHOTOS_PER_USER - counts.mine, SPOT_PHOTOS_MAX - counts.all));
  return (
    <div className="flex flex-col gap-8">
      {user && !enabled && <p className="rounded-2xl bg-paper-2 px-4 py-3 text-sm text-ink-2">{copy.spot.contributionsPaused}</p>}
      <SpotDescription
        spotId={spot.id}
        description={details.description}
        editedBy={details.descriptionEditedBy}
        editedAt={details.descriptionEditedAt}
        canEdit={canEdit}
        signedIn={Boolean(user)}
        signInHref={signInHref}
      />
      <SpotPhotos
        spotId={spot.id}
        viewerId={user?.id ?? null}
        photos={photos.map((p) => ({ id: p.id, width: p.width, height: p.height, caption: copy.spot.photoBy(p.by) }))}
        mine={mine}
        room={room}
        canAdd={canEdit}
        signedIn={Boolean(user)}
        signInHref={signInHref}
      />
    </div>
  );
}

async function SourceLine({ spot }: { spot: SpotSummary }) {
  if (spot.source !== "community") return <p className="mt-3 text-xs text-ink-3">{copy.spot.source}</p>;
  const { addedBy } = await getSpotDetails(spot.id);
  return <p className="mt-3 text-xs text-ink-3">{addedBy ? copy.spot.addedBy(addedBy) : copy.spot.community}</p>;
}

async function ReviewsPanel({ spot }: { spot: SpotSummary }) {
  const [reviews, user, enabled] = await Promise.all([getReviews(spot.id), getSessionUser(), reviewsEnabled()]);
  const mine = user ? reviews.find((r) => r.author.id === user.id) : undefined;
  return (
    <div>
      {!enabled ? (
        <p className="rounded-2xl bg-paper-2 px-4 py-3 text-sm text-ink-2">{copy.reviews.disabled}</p>
      ) : user ? (
        <ReviewForm spotId={spot.id} existing={mine ? { rating: mine.rating, comment: mine.comment } : null} />
      ) : (
        <Link
          href={`/sign-in?next=/spots/${spot.slug}%23avis`}
          className="flex h-12 items-center justify-center rounded-full border border-ink/15 font-medium hover:border-ink/30"
        >
          {copy.reviews.signInToReview}
        </Link>
      )}
      <div className="mt-4">
        <ReviewList reviews={reviews} excludeUserId={enabled ? user?.id : undefined} />
      </div>
    </div>
  );
}

/**
 * The pitch's public games plus the viewer's own games here (logged by them or tagged with them),
 * private ones included: the same games their carnet shows, so "Played" on the list always has
 * games behind it. Private games stay visible only to the people `getSessionForViewer` lets in.
 */
async function viewerGames(spotId: string): Promise<{ sessions: SessionView[]; ownPrivate: number; viewerId?: string }> {
  const user = await getSessionUser();
  const [publicGames, carnet] = await Promise.all([getSpotSessions(spotId), user ? getCarnetSessions(user.id) : []]);
  const own = carnet.filter((s) => s.spot.id === spotId);
  const ownIds = new Set(own.map((s) => s.id));
  const sessions = [...own, ...publicGames.filter((s) => !ownIds.has(s.id))].sort((a, b) => b.playedAt.localeCompare(a.playedAt));
  return { sessions, ownPrivate: own.filter((s) => s.visibility === "private").length, viewerId: user?.id };
}

async function GamesCount({ spot }: { spot: SpotSummary }) {
  const { ownPrivate } = await viewerGames(spot.id);
  return <TabCount n={spot.publicSessionCount + ownPrivate} />;
}

async function GamesPanel({ spot }: { spot: SpotSummary }) {
  const { sessions, viewerId } = await viewerGames(spot.id);
  if (sessions.length === 0) {
    return (
      <div className="py-6 text-center">
        <p className="font-display text-lg text-ink-2 italic">{copy.spot.noGamesYet}</p>
        <Link href={`/partie/nouvelle?spot=${spot.slug}`} className="mt-2 inline-block text-sm font-medium text-terra">
          <Fr term={copy.log.title} /> →
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {sessions.map((s) => (
        <li key={s.id}>
          <SessionCard session={s} viewerId={viewerId} showSpot={false} />
        </li>
      ))}
    </ul>
  );
}

function PanelSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-busy>
      <div className="h-24 rounded-2xl bg-paper-2" />
      <div className="h-16 rounded-2xl bg-paper-2" />
    </div>
  );
}
