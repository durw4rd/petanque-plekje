import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { magicLink, username } from "better-auth/plugins";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { players } from "@/db/schema";
import { sendMagicLinkEmail } from "@/lib/email";
import { siteUrl } from "@/lib/site";

const googleConfigured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const auth = betterAuth({
  appName: "Plekje",
  baseURL: {
    allowedHosts: [
      "localhost:3000",
      "127.0.0.1:3000",
      "petanque-plekje.vercel.app",
      "petanque-plekje-*.vercel.app",
      ...(process.env.VERCEL_PROJECT_PRODUCTION_URL ? [process.env.VERCEL_PROJECT_PRODUCTION_URL] : []),
    ],
    fallback: siteUrl(),
  },
  database: drizzleAdapter(db, { provider: "pg", schema, transaction: true }),
  session: {
    expiresIn: 60 * 60 * 24 * 60, // 60 days: people log games weeks apart
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },
  socialProviders: googleConfigured
    ? {
        google: {
          clientId: process.env.GOOGLE_CLIENT_ID!,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          prompt: "select_account",
        },
      }
    : undefined,
  plugins: [
    username({ minUsernameLength: 3, maxUsernameLength: 24 }),
    magicLink({
      expiresIn: 10 * 60,
      sendMagicLink: async ({ email, url }) => sendMagicLinkEmail(email, url),
    }),
    nextCookies(),
  ],
  databaseHooks: {
    user: {
      create: {
        // Every carnet starts with a player that is the user themself ("Moi").
        after: async (user) => {
          await db
            .insert(players)
            .values({ ownerUserId: user.id, displayName: user.name || "Moi", linkedUserId: user.id, isSelf: true })
            .onConflictDoNothing();
        },
      },
    },
  },
});

/** Email links need a sender in production; locally they're printed to the dev server log. */
export const authMethods = {
  google: googleConfigured,
  magicLink: Boolean(process.env.RESEND_API_KEY) || process.env.NODE_ENV !== "production",
};
