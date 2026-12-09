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
  // host-registration reaches tools through their contract only.
  "host-registration->tools",
]);

/** Contexts Biome holds to `contract/` and `application/`: data for `generate-biome-boundaries`. */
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
