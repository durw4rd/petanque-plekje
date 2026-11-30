import { z } from "zod";
import { insideMapBounds } from "./geo";

export const REVIEW_MAX = 1000;
export const COMMENT_MAX = 1500;

/** A rating and an optional comment, without the pitch: reviews and the log flow both use it. */
export const reviewBody = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(REVIEW_MAX, `Keep it under ${REVIEW_MAX} characters.`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});

export const reviewInput = reviewBody.extend({ spotId: z.uuid() });
export type ReviewInput = z.infer<typeof reviewInput>;

export const usernameInput = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "At least 3 characters.")
  .max(24, "At most 24 characters.")
  .regex(/^[a-z0-9_]+$/, "Letters, numbers and underscores only.");

/* ------------------------------------------------------------------ */
/* Sessions (carnet de jeu)                                            */
/* ------------------------------------------------------------------ */

const playerRef = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("existing"), playerId: z.uuid() }),
  z.object({
    kind: z.literal("new"),
    /** Client-side id, so games can refer to a player that doesn't exist yet. */
    tempId: z.string().min(1).max(40),
    displayName: z.string().trim().min(1, "Give the player a name.").max(40),
    linkUsername: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^[a-z0-9_]{3,24}$/)
      .optional()
      .nullable(),
  }),
]);
export type PlayerRef = z.infer<typeof playerRef>;

export const playerKey = (p: PlayerRef) => (p.kind === "existing" ? p.playerId : p.tempId);

const gameInput = z
  .object({
    teamA: z.array(z.string().min(1)).min(1, "Each team needs a player.").max(3),
    teamB: z.array(z.string().min(1)).min(1, "Each team needs a player.").max(3),
    scoreA: z.coerce.number().int().min(0).max(99),
    scoreB: z.coerce.number().int().min(0).max(99),
    targetScore: z.coerce.number().int().min(1).max(99).default(13),
  })
  .refine((g) => g.teamA.every((p) => !g.teamB.includes(p)), "A player can't be on both teams.");
export type GameInput = z.infer<typeof gameInput>;

export const sessionInput = z
  .object({
    spotId: z.uuid(),
    playedAt: z.coerce.date().refine((d) => d.getTime() <= Date.now() + 5 * 60_000, "That's in the future."),
    visibility: z.enum(["public", "private"]),
    comment: z
      .string()
      .trim()
      .max(COMMENT_MAX)
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    players: z.array(playerRef).min(2, "A game needs at least two players.").max(12),
    games: z.array(gameInput).min(1, "Add a score.").max(20),
    /** Optional review of the pitch, saved with the game. */
    review: reviewBody.optional().nullable(),
  })
  .superRefine((s, ctx) => {
    const keys = new Set(s.players.map(playerKey));
    s.games.forEach((g, i) => {
      for (const k of [...g.teamA, ...g.teamB]) {
        if (!keys.has(k)) ctx.addIssue({ code: "custom", message: `Game ${i + 1} has an unknown player.`, path: ["games", i] });
      }
    });
  });
export type SessionInput = z.infer<typeof sessionInput>;

export function formatFor(teamA: number, teamB: number): "tete-a-tete" | "doublette" | "triplette" | "libre" {
  if (teamA !== teamB) return "libre";
  return teamA === 1 ? "tete-a-tete" : teamA === 2 ? "doublette" : teamA === 3 ? "triplette" : "libre";
}

/**
 * Turns a game's player keys into roster ids. Two keys can land on one roster player (the same new
 * name typed twice, or a new name matching someone already picked), so each team is deduped and a
 * player who ends up on both teams is refused (null). The format follows the deduped teams.
 */
export function resolveTeams(game: Pick<GameInput, "teamA" | "teamB">, idOf: (key: string) => string) {
  const teamA = [...new Set(game.teamA.map(idOf))];
  const teamB = [...new Set(game.teamB.map(idOf))];
  if (teamA.some((id) => teamB.includes(id))) return null;
  return { teamA, teamB, format: formatFor(teamA.length, teamB.length) };
}

/* ------------------------------------------------------------------ */
/* What players add to pitches                                         */
/* ------------------------------------------------------------------ */

export const SPOT_NAME_MAX = 80;
export const DESCRIPTION_MAX = 1000;
/** Surfaces as the city's data spells them; `surfaceLabel` in lib/format.ts shows them in English. */
export const SPOT_SURFACES = ["Gravel", "Grind", "Zand"] as const;
/** A new pitch closer than this to an active one is refused as a duplicate. */
export const DUPLICATE_BLOCK_M = 25;
/** Within this distance the form asks "already on the map?" but lets you carry on. */
export const DUPLICATE_WARN_M = 100;
export const SPOTS_PER_USER_PER_DAY = 5;
export const SPOT_PHOTOS_PER_USER = 6;
export const SPOT_PHOTOS_MAX = 40;
export const SPOT_PHOTO_MAX_MB = 8;
/** Pitch photo files one player may upload in a day, attached or not. */
export const SPOT_UPLOADS_PER_DAY = 30;
/** Every pitch photo file a player has uploaded lives under this prefix. */
export const userSpotPhotoPrefix = (userId: string) => `spot-photos/${userId}/`;
/** Where a player's photos of one pitch go in Blob. The user id in the path is what proves who uploaded a file. */
export const spotPhotoPrefix = (spotId: string, userId: string) => `${userSpotPhotoPrefix(userId)}${spotId}/`;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep it under ${max} characters.`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

export const spotInput = z
  .object({
    name: z.string().trim().min(3, "Give the pitch a name.").max(SPOT_NAME_MAX, `At most ${SPOT_NAME_MAX} characters.`),
    lat: z.coerce.number(),
    lng: z.coerce.number(),
    pitchCount: z.coerce.number().int().min(1, "At least one pitch.").max(20, "At most 20 pitches."),
    surface: z
      .enum(SPOT_SURFACES)
      .optional()
      .nullable()
      .transform((v) => v ?? null),
    description: optionalText(DESCRIPTION_MAX),
  })
  .refine((s) => insideMapBounds(s), { message: "That's outside Amsterdam.", path: ["lat"] });
export type SpotInput = z.input<typeof spotInput>;

export const spotDescriptionInput = z.object({
  spotId: z.uuid(),
  description: optionalText(DESCRIPTION_MAX),
});

/** What the browser reports after uploading pitch photos straight to Blob. */
export const attachPhotosInput = z.object({
  spotId: z.uuid(),
  photos: z
    .array(
      z.object({
        pathname: z.string().min(1).max(300),
        width: z.number().int().min(1).max(10_000),
        height: z.number().int().min(1).max(10_000),
      }),
    )
    .min(1)
    .max(SPOT_PHOTOS_PER_USER),
});
