import "server-only";
import { init, type LDClient, type LDContext } from "@launchdarkly/node-server-sdk";
import type { Adapter } from "flags";
import { connection } from "next/server";

/**
 * A Flags SDK adapter backed by the LaunchDarkly Node server SDK and a server-side SDK key.
 * Used when the project connects an existing LaunchDarkly account by SDK key instead of
 * through the Vercel integration's Global Config sync. One streaming client per instance,
 * shared across requests (Fluid Compute reuses instances).
 *
 * Each decision waits for `connection()` first: the SDK reads the clock while evaluating, which
 * Cache Components refuses during prerender ("Date.now() while prerendering"), and a flag's
 * answer depends on who is asking anyway. Callers already sit inside <Suspense>.
 */
const globalForLd = globalThis as unknown as { plekjeLdClient?: Promise<LDClient> };

function client(sdkKey: string): Promise<LDClient> {
  if (!globalForLd.plekjeLdClient) {
    const c = init(sdkKey, { diagnosticOptOut: true });
    globalForLd.plekjeLdClient = c
      .waitForInitialization({ timeout: 5 })
      .then(() => c)
      .catch(() => c); // Serve defaults (and keep retrying in the background) if LaunchDarkly is slow.
  }
  return globalForLd.plekjeLdClient;
}

const ADAPTER_ID = Symbol("plekje-ld-node");

export function createLdNodeAdapter(sdkKey: string) {
  return {
    variation<T>({ defaultValue }: { defaultValue: T }): Adapter<T, LDContext> {
      return {
        adapterId: ADAPTER_ID,
        origin: (key) => `https://app.launchdarkly.com/projects/${process.env.LAUNCHDARKLY_PROJECT_SLUG ?? "default"}/flags/${key}`,
        decide: async ({ key, entities }) => {
          await connection();
          const ld = await client(sdkKey);
          return (await ld.variation(key, entities ?? { kind: "user", key: "anonymous", anonymous: true }, defaultValue)) as T;
        },
        bulkDecide: async ({ flags, entities }) => {
          await connection();
          const ld = await client(sdkKey);
          const state = await ld.allFlagsState(entities ?? { kind: "user", key: "anonymous", anonymous: true });
          const out: Record<string, T> = {};
          for (const f of flags) {
            const v = state.getFlagValue(f.key);
            if (v !== undefined) out[f.key] = v as T;
          }
          return out;
        },
      };
    },
  };
}
