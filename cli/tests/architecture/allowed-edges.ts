/** The context edge table: which context may import which, and which contexts Biome holds. */

/** Exactly these edges between contexts, plus every context to shared. */
export const ALLOWED = new Set([
  "translate->tools",
  // The token a fetch carries (`contract/token-provider.ts`).
  "distribution->auth",
  // The token the changelog fetch carries (`contract/token-provider.ts`).
  "update->auth",
  // Installation reads the installed tools' profiles.
  "installation->tools",
  // host-registration reaches tools only through its contract; Biome keeps tools' domain and application out of reach.
  "host-registration->tools",
]);

/** Contexts whose interior Biome's folder groups hold; the list is data for `generate-biome-boundaries.mjs`. */
export const HELD_BY_BIOME: readonly string[] = [
  "auth",
  "distribution",
  "host-registration",
  "installation",
  "machine-claims",
  "recipes",
  "telemetry",
  "tools",
  "translate",
  "update",
];
