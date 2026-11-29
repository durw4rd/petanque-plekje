import { z } from "zod";

export const REVIEW_MAX = 1000;
export const COMMENT_MAX = 1500;

export const reviewInput = z.object({
  spotId: z.uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(REVIEW_MAX, `Keep it under ${REVIEW_MAX} characters.`)
    .optional()
    .transform((v) => (v ? v : null)),
});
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
