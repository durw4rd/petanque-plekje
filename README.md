# Plekje · pétanque à Amsterdam

Every public pétanque pitch in Amsterdam on one map, and a carnet to log your games.

- **Carte / Liste:** 58 pitches from the city's open data, sorted by distance from you.
- **Spot pages:** facts, reviews (rated in boules), and the public games played there.
- **Carnet de jeu:** log a session at a pitch: who played (tag other Plekje users by @username), each game's score, a comment and photos. Your stats: win rate, streak, fannies, favourite pitch, best partner.

## Stack

| Part | Choice |
|---|---|
| App | Next.js 16 (App Router, Cache Components) on Vercel, region `fra1` |
| Data | Neon Postgres via the Vercel Marketplace, Drizzle ORM (`db/schema.ts`) |
| Auth | Better Auth: Google + email magic link (Resend) + usernames |
| Photos | Vercel Blob, private store; browser uploads straight to Blob; game photos served by `/api/photos/[id]` after a visibility check, pitch photos by `/api/spot-photos/[id]` while published |
| Map | MapLibre GL + OpenFreeMap vector tiles, custom "Papier" style (`components/map/map-style.ts`) |
| Flags | LaunchDarkly through the Flags SDK (`flags.ts`) |
| Pitch data | `api.data.amsterdam.nl/v1/sport` (speeltoestellen, velden, aanbieders) + `gebieden` for neighbourhoods |

## Run locally

```bash
pnpm install
vercel link
vercel env pull .env.local --yes
pnpm db:migrate
pnpm sync
pnpm dev
```

Without an email provider, magic links are printed in the dev server log.

## Deploy

Pushes to `main` deploy to production at https://petanque-plekje.vercel.app; other branches get preview deployments. Environment variables live in Vercel; `vercel env pull .env.local --yes` syncs them locally.

## Scripts

| Script | What it does |
|---|---|
| `pnpm sync` | Imports pitches and clubs from the Amsterdam API (also runs nightly via the `amsterdam-sync` schedule in `vercel.ts`) |
| `pnpm test` | Vitest: data normalisation (on saved API fixtures), stats, validation |
| `pnpm icons` | Regenerates every logo, favicon and app icon from `lib/brand/mark.ts` |
| `pnpm db:generate` / `pnpm db:migrate` | Drizzle migrations |
| `LD_API_TOKEN=… pnpm tsx scripts/ld-create-flags.ts` | Creates the LaunchDarkly project and flags |

## Environment

| Variable | Source |
|---|---|
| `DATABASE_URL`, `DATABASE_URL_UNPOOLED` | Neon integration |
| `BLOB_READ_WRITE_TOKEN` | Blob store |
| `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth client; redirect URI `https://<host>/api/auth/callback/google` |
| `RESEND_API_KEY`, `EMAIL_FROM` | Resend account; `EMAIL_FROM` must be on a domain verified in Resend |
| `CRON_SECRET` | Random string; protects `/api/sync` |
| `LAUNCHDARKLY_SDK_KEY` | Server-side SDK key of the LaunchDarkly environment, **or** the Vercel integration's `LAUNCHDARKLY_CLIENT_SIDE_ID` + `LAUNCHDARKLY_PROJECT_SLUG` + `EXPERIMENTATION_CONFIG` |
| `FLAGS_SECRET` | Optional, enables Flags Explorer in the Vercel Toolbar |

## Feature flags

| Key | Type | Purpose |
|---|---|---|
| `reviews-enabled` | boolean | Kill switch for posting reviews |
| `session-logging-enabled` | boolean | Partie tab, "Jouer ici" and session writes |
| `contributions-enabled` | boolean | Kill switch for adding pitches, pitch descriptions and pitch photos |
| `session-settings` | JSON | `{maxPhotos, maxPhotoMB, defaultVisibility, targetScore}` |
| `show-clubs` | boolean | Club markers and list section |
| `default-view` | `map` / `list` | First tab for new visitors |
| `map-style` | `papier` / `amsterdam-topo` | Base map |
| `auth-providers` | JSON | `{google, magicLink}` |
| `data-sources` | JSON | Sync endpoints and filters, on/off |

Without LaunchDarkly env vars every flag serves its default, so the app always runs.

The three `*-enabled` flags are kill switches: they serve `false` while their targeting is off, so switching one off in LaunchDarkly pauses the feature. `scripts/ld-create-flags.ts` turns them on as it creates them.

## Contributions and moderation

Signed-in players can add pitches the city's data misses (`/terrain/nouveau`), write a pitch description and upload public pitch photos. All of it goes live straight away, credited to the player, and every change is recorded in `spot_edits` (who, what, before and after). Community pitches have `spots.source = 'community'`; the nightly sync never deactivates them. The `contributions-enabled` flag pauses adding; reading keeps working.

To take something back, call the moderation endpoint with the sync secret:

```bash
curl -X POST https://petanque-plekje.vercel.app/api/moderate -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" -d '{"action":"hide-photo","photoId":"<uuid>"}'
```

| Action | Body | Effect |
|---|---|---|
| `hide-photo` / `show-photo` | `photoId` | Hides or restores a pitch photo (the image 404s; shared caches clear within 10 minutes) |
| `hide-spot` / `show-spot` | `slug` | Takes a community pitch off the map, or puts it back; its games and reviews stay |
| `restore-description` | `editId` | Puts back the description from before that `spot_edits` row |

Find ids with `select * from spot_edits order by created_at desc`.

## Brand

See `brand/README.md`. Data: Gemeente Amsterdam open data. Map: © OpenStreetMap contributors, OpenFreeMap. Plekje is not affiliated with the Gemeente Amsterdam.
