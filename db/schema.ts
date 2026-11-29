import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export * from "./auth-schema";

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ------------------------------------------------------------------ */
/* Pitches (synced from api.data.amsterdam.nl)                         */
/* ------------------------------------------------------------------ */

export const spotKind = pgEnum("spot_kind", ["public", "sportpark"]);
/** Where a pitch came from. The Amsterdam sync only ever touches `amsterdam` rows. */
export const spotSource = pgEnum("spot_source", ["amsterdam", "community"]);

export const spots = pgTable(
  "spots",
  {
    id: uuid().primaryKey().defaultRandom(),
    /** Set once on insert so shared links keep working if the city renames a spot. */
    slug: text().notNull().unique(),
    kind: spotKind().notNull(),
    source: spotSource().notNull().default("amsterdam"),
    /** e.g. `speelplek:8386542`, `park:1564126`, or `community:<uuid>` for pitches players added */
    sourceKey: text().notNull().unique(),
    name: text().notNull(),
    lat: doublePrecision().notNull(),
    lng: doublePrecision().notNull(),
    pitchCount: integer().notNull().default(1),
    surface: text(),
    areaM2: integer(),
    yearBuilt: integer(),
    buurt: text(),
    wijk: text(),
    stadsdeel: text(),
    isActive: boolean().notNull().default(true),
    raw: jsonb().notNull(),
    syncedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    /** The player who added a community pitch. Kept null when their account goes, so the pitch stays. */
    addedBy: text().references(() => user.id, { onDelete: "set null" }),
    /** Written by players, wiki-style; every change is also in `spot_edits`. */
    description: text(),
    descriptionUpdatedBy: text().references(() => user.id, { onDelete: "set null" }),
    descriptionUpdatedAt: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [index("spots_active_idx").on(t.isActive)],
);

export const clubs = pgTable("clubs", {
  id: uuid().primaryKey().defaultRandom(),
  sourceId: integer().notNull().unique(),
  name: text().notNull(),
  facilityName: text(),
  website: text(),
  address: text(),
  postcode: text(),
  lat: doublePrecision().notNull(),
  lng: doublePrecision().notNull(),
  isActive: boolean().notNull().default(true),
  syncedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  ...timestamps,
});

/* ------------------------------------------------------------------ */
/* Reviews                                                             */
/* ------------------------------------------------------------------ */

export const contentStatus = pgEnum("content_status", ["published", "hidden"]);

/* ------------------------------------------------------------------ */
/* What players add to pitches: photos, and the history of every edit  */
/* ------------------------------------------------------------------ */

/** Public pitch photos. Private Blob objects, served by `/api/spot-photos/[id]` only while published. */
export const spotPhotos = pgTable(
  "spot_photos",
  {
    id: uuid().primaryKey().defaultRandom(),
    spotId: uuid()
      .notNull()
      .references(() => spots.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    blobPathname: text().notNull().unique(),
    width: integer().notNull(),
    height: integer().notNull(),
    status: contentStatus().notNull().default("published"),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("spot_photos_spot_idx").on(t.spotId, t.createdAt), index("spot_photos_user_idx").on(t.userId)],
);

export const spotEditKind = pgEnum("spot_edit_kind", ["create", "description", "photo_add", "photo_remove", "moderation"]);

/** Who changed what on a pitch, with before and after, so any edit can be undone. */
export const spotEdits = pgTable(
  "spot_edits",
  {
    id: uuid().primaryKey().defaultRandom(),
    spotId: uuid()
      .notNull()
      .references(() => spots.id, { onDelete: "cascade" }),
    /** Null for moderation, or after the author deleted their account. */
    userId: text().references(() => user.id, { onDelete: "set null" }),
    kind: spotEditKind().notNull(),
    before: jsonb(),
    after: jsonb(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("spot_edits_spot_idx").on(t.spotId, t.createdAt), index("spot_edits_user_idx").on(t.userId, t.createdAt)],
);

export const reviews = pgTable(
  "reviews",
  {
    id: uuid().primaryKey().defaultRandom(),
    spotId: uuid()
      .notNull()
      .references(() => spots.id, { onDelete: "cascade" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer().notNull(),
    comment: text(),
    status: contentStatus().notNull().default("published"),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("reviews_spot_user_uq").on(t.spotId, t.userId),
    index("reviews_spot_idx").on(t.spotId),
    check("reviews_rating_range", sql`${t.rating} between 1 and 5`),
  ],
);

/* ------------------------------------------------------------------ */
/* Carnet de jeu                                                       */
/* ------------------------------------------------------------------ */

export const players = pgTable(
  "players",
  {
    id: uuid().primaryKey().defaultRandom(),
    ownerUserId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    displayName: text().notNull(),
    /** Set when the name is tagged to another Plekje user (or to the owner for "Moi"). */
    linkedUserId: text().references(() => user.id, { onDelete: "set null" }),
    isSelf: boolean().notNull().default(false),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("players_owner_name_uq").on(t.ownerUserId, sql`lower(${t.displayName})`),
    index("players_linked_idx").on(t.linkedUserId),
  ],
);

export const visibility = pgEnum("visibility", ["public", "private"]);

export const playSessions = pgTable(
  "play_sessions",
  {
    id: uuid().primaryKey().defaultRandom(),
    spotId: uuid()
      .notNull()
      .references(() => spots.id, { onDelete: "restrict" }),
    createdBy: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    playedAt: timestamp({ withTimezone: true }).notNull(),
    visibility: visibility().notNull().default("public"),
    comment: text(),
    ...timestamps,
  },
  (t) => [
    index("play_sessions_spot_idx").on(t.spotId, t.playedAt),
    index("play_sessions_creator_idx").on(t.createdBy, t.playedAt),
  ],
);

export const gameFormat = pgEnum("game_format", [
  "tete-a-tete",
  "doublette",
  "triplette",
  "libre",
]);

export const games = pgTable(
  "games",
  {
    id: uuid().primaryKey().defaultRandom(),
    sessionId: uuid()
      .notNull()
      .references(() => playSessions.id, { onDelete: "cascade" }),
    seq: integer().notNull(),
    format: gameFormat().notNull(),
    scoreA: integer().notNull(),
    scoreB: integer().notNull(),
    targetScore: integer().notNull().default(13),
  },
  (t) => [
    uniqueIndex("games_session_seq_uq").on(t.sessionId, t.seq),
    check("games_scores_nonneg", sql`${t.scoreA} >= 0 and ${t.scoreB} >= 0`),
  ],
);

export const team = pgEnum("team", ["a", "b"]);

export const gamePlayers = pgTable(
  "game_players",
  {
    gameId: uuid()
      .notNull()
      .references(() => games.id, { onDelete: "cascade" }),
    playerId: uuid()
      .notNull()
      .references(() => players.id, { onDelete: "restrict" }),
    team: team().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.gameId, t.playerId] }),
    index("game_players_player_idx").on(t.playerId),
  ],
);

export const sessionPhotos = pgTable(
  "session_photos",
  {
    id: uuid().primaryKey().defaultRandom(),
    sessionId: uuid()
      .notNull()
      .references(() => playSessions.id, { onDelete: "cascade" }),
    blobPathname: text().notNull().unique(),
    width: integer().notNull(),
    height: integer().notNull(),
    seq: integer().notNull().default(0),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("session_photos_session_idx").on(t.sessionId, t.seq)],
);

/* ------------------------------------------------------------------ */
/* Relations                                                           */
/* ------------------------------------------------------------------ */

export const spotsRelations = relations(spots, ({ many }) => ({
  reviews: many(reviews),
  sessions: many(playSessions),
  photos: many(spotPhotos),
  edits: many(spotEdits),
}));

export const spotPhotosRelations = relations(spotPhotos, ({ one }) => ({
  spot: one(spots, { fields: [spotPhotos.spotId], references: [spots.id] }),
  author: one(user, { fields: [spotPhotos.userId], references: [user.id] }),
}));

export const spotEditsRelations = relations(spotEdits, ({ one }) => ({
  spot: one(spots, { fields: [spotEdits.spotId], references: [spots.id] }),
  author: one(user, { fields: [spotEdits.userId], references: [user.id] }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  spot: one(spots, { fields: [reviews.spotId], references: [spots.id] }),
  author: one(user, { fields: [reviews.userId], references: [user.id] }),
}));

export const playersRelations = relations(players, ({ one, many }) => ({
  owner: one(user, { fields: [players.ownerUserId], references: [user.id] }),
  linkedUser: one(user, { fields: [players.linkedUserId], references: [user.id] }),
  games: many(gamePlayers),
}));

export const playSessionsRelations = relations(playSessions, ({ one, many }) => ({
  spot: one(spots, { fields: [playSessions.spotId], references: [spots.id] }),
  creator: one(user, { fields: [playSessions.createdBy], references: [user.id] }),
  games: many(games),
  photos: many(sessionPhotos),
}));

export const gamesRelations = relations(games, ({ one, many }) => ({
  session: one(playSessions, { fields: [games.sessionId], references: [playSessions.id] }),
  players: many(gamePlayers),
}));

export const gamePlayersRelations = relations(gamePlayers, ({ one }) => ({
  game: one(games, { fields: [gamePlayers.gameId], references: [games.id] }),
  player: one(players, { fields: [gamePlayers.playerId], references: [players.id] }),
}));

export const sessionPhotosRelations = relations(sessionPhotos, ({ one }) => ({
  session: one(playSessions, { fields: [sessionPhotos.sessionId], references: [playSessions.id] }),
}));
