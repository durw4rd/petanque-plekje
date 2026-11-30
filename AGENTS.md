<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Plekje

Every public pétanque pitch in Amsterdam on one map, plus a carnet for logging games. Live at https://petanque-plekje.vercel.app. Setup and environment variables are in `README.md`; brand rules in `brand/README.md`.

## Before you change anything

- **Local dev uses the production database.** `vercel env pull` gives development the same Neon `DATABASE_URL` as production, so anything you create locally (users, reviews, games, photos) is real data. Use obviously named test accounts and delete everything you created before you finish: remove a game's photos from Blob first (`del()`), then the rows (`game_players` → `players` is `restrict`, so delete games before players).
- **A push to `main` deploys production**; other branches get preview URLs. Don't push to `main` or run `vercel deploy --prod` without the owner's go-ahead. Changes go live through a pull request: a GitHub Copilot review, its findings addressed, then a squash merge once the review and checks are clean (the owner's `/go-live` skill runs this). Apply any production migration before merging the code that needs it.
- **Secrets live only in Vercel** (team `durw4rds-projects`, project `petanque-plekje`). Sync with `vercel env pull .env.local --yes` and never commit `.env*`; the repo is public. New keys: `vercel env add NAME --environment production,preview,development`, with the owner typing secret values themselves.

## Commands

`pnpm dev` · `pnpm test` (Vitest) · `pnpm typecheck` · `pnpm lint` · `pnpm db:generate` then `pnpm db:migrate` after schema changes · `pnpm sync` (import pitches from the city API) · `pnpm icons` (regenerate every logo, favicon and app icon from `lib/brand/mark.ts`; don't hand-edit the generated files).

Run test, typecheck and lint before committing.

## Signing in locally

Sign-in emails go out through Resend when `RESEND_API_KEY` is set. To get the link in the dev server log instead, start the server with `RESEND_API_KEY= pnpm dev`. Google sign-in works on `localhost:3000` and production only; preview hostnames aren't registered with Google.

## Next.js 16 conventions used here

- Cache Components are on. Loaders in `lib/data/` use `'use cache'` with `cacheTag`; server actions invalidate with `updateTag`, route handlers with `revalidateTag(tag, 'max')`.
- Anything that reads cookies, headers, `params`, `searchParams` or the session sits inside `<Suspense>`. `getSessionUser()` calls `connection()` first.
- `redirect()` and `notFound()` inside Suspense stream with HTTP 200. When testing, check the page content, not the status code.
- `proxy.ts` (the renamed middleware) sets the anonymous `pk_anon` cookie used for flag targeting.

## Where things go

- UI strings: `lib/copy.ts`. The UI is English; French is decoration ("Carnet", "Jouer ici", "Fanny !"). Words with a French twin are `term(fr, en, note?)`, with `en` written as a label, and are rendered with `<Fr term={…} />` (`components/ui/fr.tsx`): the English shows, and now and then it turns into the French (a card flip inside links and buttons, a crossfade in text), also on hover, focus or a tap on plain text. Pass `lower` mid-sentence. A few words stay French on purpose ("Moi", and the game formats Tête-à-tête, Doublette, Triplette, Partie libre, which are `frenchTerm`s whose English is the occasional twin). New terms show up in the Lexique (glossary) on À propos automatically.
- Design tokens: `app/globals.css` (`@theme`). Selects get their chevron from a global rule there; never ship the native arrow. Tailwind v4 runs through `@tailwindcss/postcss`.
- Feature flags: `flags.ts`. A new flag also needs an entry in `scripts/ld-create-flags.ts`, a row in the README table and a safe default: the app must work with no LaunchDarkly configured.
- Validation: zod schemas in `lib/validation.ts`. Stats: `lib/stats.ts`. Both have unit tests in `tests/`.
- Map: `components/map/` (MapLibre with OpenFreeMap tiles; styles in `map-style.ts`). `scripts/vendor-assets.mjs` copies the MapLibre worker to `public/vendor` on install, dev and build.

## Rules that protect users

- Session photos are private Blob objects, served only through `app/api/photos/[id]` after a visibility check. Never expose blob URLs or make the store public.
- Public views show untagged players as "First L." and tagged players by @username (`lib/data/sessions.ts`).
- The privacy page (`app/(main)/confidentialite`) says exactly what is stored and which services see it. Update it in the same change whenever that changes: new data, a new third-party service, a new cookie.
- The Amsterdam sync never deletes spots. Missing ones are marked inactive so their reviews and games survive. Keep slugs stable.
- Players can add pitches (`spots.source = 'community'`). The sync only ever deactivates `source = 'amsterdam'` rows; keep it that way, and keep `scripts/reset-spots.ts` refusing to run while community pitches exist.
- Pitch photos (`spot_photos`) are public but still private Blob objects, served only by `app/api/spot-photos/[id]` while `status = 'published'`. Pitch descriptions and photos log every change in `spot_edits`; the owner undoes things with `POST /api/moderate` (see the README).

## Gotchas

- Amsterdam API: send `Accept: application/hal+json` (plain JSON gets a 406), and `application/geo+json` with `_format=geojson` for features.
- MapLibre's CSS sets `position: relative` on the map container and positions markers itself. Keep the map inside a sized wrapper div and never set `position` on marker elements.
- Deleting a game in the UI opens a native `confirm()`, which freezes browser automation. Remove test data with a script instead.
- `vercel env add --force` across several environments can leave overlapping entries. Check `vercel env ls` afterwards.
