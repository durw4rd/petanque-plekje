import { createFlagsDiscoveryEndpoint, getProviderData } from "flags/next";
import {
  authProviders,
  dataSources,
  defaultView,
  mapStyleFlag,
  reviewsEnabled,
  sessionLoggingEnabled,
  sessionSettings,
  showClubs,
} from "@/flags";

/** Lets the Vercel Toolbar's Flags Explorer list Plekje's flags and override them for you. Needs FLAGS_SECRET. */
export const GET = createFlagsDiscoveryEndpoint(() =>
  getProviderData({
    reviewsEnabled,
    sessionLoggingEnabled,
    sessionSettings,
    showClubs,
    defaultView,
    mapStyleFlag,
    authProviders,
    dataSources,
  }),
);
