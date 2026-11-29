/**
 * Creates Plekje's LaunchDarkly project and flags (idempotent: existing ones are left alone).
 *
 *   LD_API_TOKEN=api-xxxx pnpm tsx scripts/ld-create-flags.ts
 *
 * Use a personal API access token with Writer role from your own account
 * (LaunchDarkly → Account settings → Authorization). It's read from the environment only.
 */
import { DEFAULT_DATA_SOURCES } from "@/lib/amsterdam/types";

const API = "https://app.launchdarkly.com/api/v2";
const PROJECT = process.env.LAUNCHDARKLY_PROJECT_SLUG ?? "petanque-plekje";
const token = process.env.LD_API_TOKEN;
if (!token) {
  console.error("Set LD_API_TOKEN to a LaunchDarkly API access token.");
  process.exit(1);
}

type Variation = { value: unknown; name: string; description?: string };
type FlagDef = {
  key: string;
  name: string;
  description: string;
  variations: Variation[];
  on: number;
  off: number;
  /** Boolean kill switch: serves Off while its toggle is off, so the toggle is the pause button. Turned on as soon as it's created. */
  killSwitch?: true;
};

const bool = (onName: string, offName: string): Variation[] => [
  { value: true, name: onName },
  { value: false, name: offName },
];

const FLAGS: FlagDef[] = [
  {
    key: "reviews-enabled",
    name: "Reviews enabled",
    description: "Kill switch for posting reviews. Reading reviews keeps working.",
    variations: bool("On", "Off"),
    on: 0,
    off: 1,
    killSwitch: true,
  },
  {
    key: "session-logging-enabled",
    name: "Session logging enabled",
    description: "Shows the Partie tab and 'Jouer ici', and allows logging sessions.",
    variations: bool("On", "Off"),
    on: 0,
    off: 1,
    killSwitch: true,
  },
  {
    key: "contributions-enabled",
    name: "Contributions enabled",
    description: "Kill switch for adding pitches, editing pitch descriptions and uploading pitch photos. Reading keeps working.",
    variations: bool("On", "Off"),
    on: 0,
    off: 1,
    killSwitch: true,
  },
  {
    key: "session-settings",
    name: "Session settings",
    description: "Logbook config: photo limits, default visibility, target score.",
    variations: [
      { value: { maxPhotos: 6, maxPhotoMB: 8, defaultVisibility: "public", targetScore: 13 }, name: "Default" },
      { value: { maxPhotos: 0, maxPhotoMB: 8, defaultVisibility: "public", targetScore: 13 }, name: "No photos" },
      { value: { maxPhotos: 6, maxPhotoMB: 8, defaultVisibility: "private", targetScore: 13 }, name: "Private by default" },
    ],
    on: 0,
    off: 0,
  },
  {
    key: "show-clubs",
    name: "Show clubs",
    description: "Show pétanque clubs on the map and list.",
    variations: bool("Shown", "Hidden"),
    on: 0,
    off: 0,
  },
  {
    key: "default-view",
    name: "Default view",
    description: "Which tab a first-time visitor lands on.",
    variations: [
      { value: "map", name: "Carte" },
      { value: "list", name: "Liste" },
    ],
    on: 0,
    off: 0,
  },
  {
    key: "map-style",
    name: "Map style",
    description: "Base map: Plekje's Papier style or the city's light topo tiles.",
    variations: [
      { value: "papier", name: "Papier" },
      { value: "amsterdam-topo", name: "Amsterdam topo" },
    ],
    on: 0,
    off: 0,
  },
  {
    key: "auth-providers",
    name: "Auth providers",
    description: "Which sign-in methods are offered.",
    variations: [
      { value: { google: true, magicLink: true }, name: "Google + email link" },
      { value: { google: true, magicLink: false }, name: "Google only" },
      { value: { google: false, magicLink: true }, name: "Email link only" },
    ],
    on: 0,
    off: 0,
  },
  {
    key: "data-sources",
    name: "Data sources",
    description: "Amsterdam open-data sync config: endpoints, filters, on/off.",
    variations: [
      { value: DEFAULT_DATA_SOURCES, name: "Amsterdam open data" },
      { value: { ...DEFAULT_DATA_SOURCES, syncEnabled: false }, name: "Sync paused" },
    ],
    on: 0,
    off: 0,
  },
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Calls the LaunchDarkly API, waiting out rate limits (429) and retrying up to 6 times. */
async function ld(path: string, init: RequestInit = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(`${API}${path}`, {
      ...init,
      headers: { Authorization: token!, "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    if (res.status !== 429 || attempt > 6) return res;
    // Prefer the reset time LaunchDarkly sends; fall back to exponential backoff.
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const retryAfter = Number(res.headers.get("retry-after"));
    const wait = reset ? Math.max(1000, reset - Date.now()) : retryAfter ? retryAfter * 1000 : 2000 * 2 ** attempt;
    console.log(`  rate limited, waiting ${Math.ceil(wait / 1000)}s…`);
    await sleep(Math.min(wait, 60_000));
  }
}

async function main() {
  const project = await ld(`/projects/${PROJECT}`);
  if (project.status === 404) {
    const created = await ld("/projects", {
      method: "POST",
      body: JSON.stringify({ key: PROJECT, name: "Plekje", tags: ["plekje"] }),
    });
    if (created.status === 409) console.log(`= project ${PROJECT} (exists)`);
    else if (!created.ok) throw new Error(`Creating project failed: ${created.status} ${await created.text()}`);
    else console.log(`Created project ${PROJECT}`);
  } else if (!project.ok) {
    throw new Error(`Reading project failed: ${project.status} ${await project.text()}`);
  }

  for (const f of FLAGS) {
    const res = await ld(`/flags/${PROJECT}`, {
      method: "POST",
      body: JSON.stringify({
        key: f.key,
        name: f.name,
        description: f.description,
        variations: f.variations,
        defaults: { onVariation: f.on, offVariation: f.off },
        temporary: false,
        tags: ["plekje"],
        clientSideAvailability: { usingEnvironmentId: false, usingMobileKey: false },
      }),
    });
    if (res.status === 409) console.log(`= ${f.key} (exists)`);
    else if (res.ok) {
      console.log(`+ ${f.key}`);
      if (f.killSwitch) await turnOnEverywhere(f.key);
    } else console.error(`! ${f.key}: ${res.status} ${await res.text()}`);
    await sleep(1500); // stay under LaunchDarkly's write rate limit
  }
  console.log(
    "\nKill switches (*-enabled) were turned on as they were created: switching one off pauses its feature." +
      "\nTurn the other new flags on in the environments you use; while a flag is off it serves its off variation.",
  );
}

/**
 * New flags start with targeting off in every environment. A kill switch serves Off while it's
 * off, so it's turned on right away; otherwise creating it would pause the feature.
 */
async function turnOnEverywhere(key: string) {
  const envs = await ld(`/projects/${PROJECT}/environments`);
  if (!envs.ok) {
    console.error(`! ${key}: couldn't list environments (${envs.status}). Turn it on in every environment now, or it serves Off.`);
    return;
  }
  const { items } = (await envs.json()) as { items: { key: string }[] };
  for (const env of items) {
    await sleep(1500);
    const res = await ld(`/flags/${PROJECT}/${key}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json; domain-model=launchdarkly.semanticpatch" },
      body: JSON.stringify({ environmentKey: env.key, instructions: [{ kind: "turnFlagOn" }] }),
    });
    if (res.ok) console.log(`  on in ${env.key}`);
    else console.error(`! ${key}: still off in ${env.key} (${res.status}), so it serves Off there. Turn it on in LaunchDarkly now.`);
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
