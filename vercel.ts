import type { VercelConfig } from "@vercel/config/v1";

export const config: VercelConfig = {
  framework: "nextjs",
  // Next to the database (Neon fra1) and the photo store (Blob fra1), and close to Amsterdam.
  regions: ["fra1"],
  schedules: {
    // Nightly refresh of pitches and clubs from api.data.amsterdam.nl.
    // A path target, because the work lives in a Next.js route handler; the route checks CRON_SECRET.
    "amsterdam-sync": {
      schedule: "30 4 * * *",
      timezone: "Europe/Amsterdam",
      path: "/api/sync",
      requestMethod: "POST",
    },
  },
};
