import "server-only";
import { createLaunchDarklyAdapter, type LDContext } from "@flags-sdk/launchdarkly";
import { dedupe, flag } from "flags/next";
import type { Adapter } from "flags";
import { DEFAULT_DATA_SOURCES, type DataSourcesConfig } from "@/lib/amsterdam/types";
import { createLdNodeAdapter } from "@/lib/flags/ld-node-adapter";
import type { MapStyleKey } from "@/components/map/map-style";

/**
 * Plekje's feature flags and remote config, served by LaunchDarkly (project `petanque-plekje`).
 *
 * Two ways to connect, picked by which env vars exist:
 * 1. LaunchDarkly's Vercel integration syncing to Global Config (fastest reads):
 *    LAUNCHDARKLY_CLIENT_SIDE_ID + LAUNCHDARKLY_PROJECT_SLUG + EXPERIMENTATION_CONFIG / GLOBAL_CONFIG.
 * 2. A server-side SDK key from an existing account: LAUNCHDARKLY_SDK_KEY.
 * With neither (local dev), every flag returns its `defaultValue`, so the app always runs.
 */

const globalConfig = process.env.EXPERIMENTATION_CONFIG ?? process.env.GLOBAL_CONFIG ?? process.env.EDGE_CONFIG;

const ld =
  process.env.LAUNCHDARKLY_CLIENT_SIDE_ID && process.env.LAUNCHDARKLY_PROJECT_SLUG && globalConfig
    ? createLaunchDarklyAdapter({
        projectSlug: process.env.LAUNCHDARKLY_PROJECT_SLUG,
        clientSideId: process.env.LAUNCHDARKLY_CLIENT_SIDE_ID,
        globalConfigConnectionString: globalConfig,
      })
    : process.env.LAUNCHDARKLY_SDK_KEY
      ? createLdNodeAdapter(process.env.LAUNCHDARKLY_SDK_KEY)
      : null;

/** Builds the LaunchDarkly context: the signed-in user, or an anonymous visitor key set by proxy.ts. */
export const identify = dedupe(async ({ cookies }: { cookies: { get: (n: string) => { value: string } | undefined } }): Promise<LDContext> => {
  const { getSessionUser } = await import("@/lib/session");
  const user = await getSessionUser().catch(() => null);
  if (user) {
    return { kind: "user", key: user.id, name: user.username ?? user.name, anonymous: false };
  }
  return { kind: "user", key: cookies.get("pk_anon")?.value ?? "anonymous", anonymous: true };
});

/** Uses LaunchDarkly when configured, otherwise the default value. */
function source<T>(defaultValue: T): { adapter: Adapter<T, LDContext> } | { decide: () => T } {
  return ld ? { adapter: ld.variation<T>({ defaultValue }) } : { decide: () => defaultValue };
}

export const reviewsEnabled = flag<boolean, LDContext>({
  key: "reviews-enabled",
  description: "Kill switch for posting reviews. Reading reviews keeps working.",
  defaultValue: true,
  options: [
    { value: true, label: "On" },
    { value: false, label: "Off" },
  ],
  identify,
  ...source(true),
});

export const sessionLoggingEnabled = flag<boolean, LDContext>({
  key: "session-logging-enabled",
  description: "Shows the Partie tab, 'Jouer ici' and allows logging sessions.",
  defaultValue: true,
  options: [
    { value: true, label: "On" },
    { value: false, label: "Off" },
  ],
  identify,
  ...source(true),
});

export const contributionsEnabled = flag<boolean, LDContext>({
  key: "contributions-enabled",
  description: "Kill switch for adding pitches, editing pitch descriptions and uploading pitch photos. Reading keeps working.",
  defaultValue: true,
  options: [
    { value: true, label: "On" },
    { value: false, label: "Off" },
  ],
  identify,
  ...source(true),
});

export type SessionSettings = {
  maxPhotos: number;
  maxPhotoMB: number;
  defaultVisibility: "public" | "private";
  targetScore: number;
};
export const DEFAULT_SESSION_SETTINGS: SessionSettings = {
  maxPhotos: 6,
  maxPhotoMB: 8,
  defaultVisibility: "public",
  targetScore: 13,
};

export const sessionSettings = flag<SessionSettings, LDContext>({
  key: "session-settings",
  description: "Logbook config: photo limits, default visibility, target score.",
  defaultValue: DEFAULT_SESSION_SETTINGS,
  identify,
  ...source(DEFAULT_SESSION_SETTINGS),
});

export const showClubs = flag<boolean, LDContext>({
  key: "show-clubs",
  description: "Show pétanque clubs on the map and list.",
  defaultValue: true,
  options: [
    { value: true, label: "Shown" },
    { value: false, label: "Hidden" },
  ],
  identify,
  ...source(true),
});

export const defaultView = flag<"map" | "list", LDContext>({
  key: "default-view",
  description: "Which tab a first-time visitor lands on.",
  defaultValue: "map",
  options: [
    { value: "map", label: "Carte" },
    { value: "list", label: "Liste" },
  ],
  identify,
  ...source<"map" | "list">("map"),
});

export const mapStyleFlag = flag<MapStyleKey, LDContext>({
  key: "map-style",
  description: "Base map: Plekje's Papier style or the city's light topo tiles.",
  defaultValue: "papier",
  options: [
    { value: "papier", label: "Papier" },
    { value: "amsterdam-topo", label: "Amsterdam topo" },
  ],
  identify,
  ...source<MapStyleKey>("papier"),
});

export type AuthProviders = { google: boolean; magicLink: boolean };
export const authProviders = flag<AuthProviders, LDContext>({
  key: "auth-providers",
  description: "Which sign-in methods are offered.",
  defaultValue: { google: true, magicLink: true },
  identify,
  ...source<AuthProviders>({ google: true, magicLink: true }),
});

export const dataSources = flag<DataSourcesConfig, LDContext>({
  key: "data-sources",
  description: "Amsterdam open-data sync config: endpoints, filters, on/off.",
  defaultValue: DEFAULT_DATA_SOURCES,
  identify,
  ...source(DEFAULT_DATA_SOURCES),
});

export const allFlags = [
  reviewsEnabled,
  sessionLoggingEnabled,
  contributionsEnabled,
  sessionSettings,
  showClubs,
  defaultView,
  mapStyleFlag,
  authProviders,
  dataSources,
];
