import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LogoMark } from "@/components/brand/logo-mark";
import { MapExplorer } from "@/components/map/map-explorer";
import { copy } from "@/lib/copy";
import { getPlayedSpotIds } from "@/lib/data/carnet";
import { getClubs, getSpots } from "@/lib/data/spots";
import { getSessionUser } from "@/lib/session";
import { defaultView, mapStyleFlag, sessionLoggingEnabled, showClubs } from "@/flags";

export default function MapPage() {
  return (
    <Suspense fallback={<MapSkeleton />}>
      <MapScreen />
    </Suspense>
  );
}

async function MapScreen() {
  // `default-view` flag: first-time visitors can land on the list instead. Picking a tab sets pk_view_chosen.
  const [view, jar] = await Promise.all([defaultView(), cookies()]);
  if (view === "list" && !jar.has("pk_view_chosen")) redirect("/liste");

  const [spots, styleKey, clubsOn, loggingEnabled, user] = await Promise.all([
    getSpots(),
    mapStyleFlag(),
    showClubs(),
    sessionLoggingEnabled(),
    getSessionUser(),
  ]);
  const [clubs, played] = await Promise.all([
    clubsOn ? getClubs() : Promise.resolve([]),
    user ? getPlayedSpotIds(user.id) : Promise.resolve([]),
  ]);
  return (
    <MapExplorer
      spots={spots}
      clubs={clubs}
      styleKey={styleKey}
      playedSpotIds={played}
      loggingEnabled={loggingEnabled}
    />
  );
}

function MapSkeleton() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[#f3ede1]">
      <LogoMark animated className="h-20 w-auto" />
      <p className="font-display text-sm text-ink-2 italic">{copy.map.loading}</p>
    </div>
  );
}
