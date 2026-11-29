import type { Metadata } from "next";
import { Suspense } from "react";
import { SpotList } from "@/components/spots/spot-list";
import { copy } from "@/lib/copy";
import { getPlayedSpotIds } from "@/lib/data/carnet";
import { getClubs, getSpots } from "@/lib/data/spots";
import { getSessionUser } from "@/lib/session";
import { showClubs } from "@/flags";

export const metadata: Metadata = {
  title: copy.list.title.fr,
  description: "All public pétanque pitches in Amsterdam, nearest first.",
};

export default function ListPage() {
  return (
    <div className="h-full overflow-y-auto">
      <Suspense fallback={<ListSkeleton />}>
        <ListScreen />
      </Suspense>
    </div>
  );
}

async function ListScreen() {
  const [spots, clubsOn, user] = await Promise.all([getSpots(), showClubs(), getSessionUser()]);
  const [clubs, played] = await Promise.all([
    clubsOn ? getClubs() : Promise.resolve([]),
    user ? getPlayedSpotIds(user.id) : Promise.resolve([]),
  ]);
  return <SpotList spots={spots} clubs={clubs} playedSpotIds={played} signedIn={Boolean(user)} />;
}

function ListSkeleton() {
  return (
    <div className="mx-auto max-w-2xl px-4 pt-6 md:px-8 md:pt-10" aria-busy>
      <div className="h-8 w-48 rounded-lg bg-paper-2" />
      <div className="mt-3 h-4 w-40 rounded bg-paper-2" />
      <div className="mt-8 flex flex-col gap-2.5">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-[88px] rounded-2xl border border-line bg-card" />
        ))}
      </div>
    </div>
  );
}
