/** The key of the repository's own git config that holds a clone's consent. */
export const CONSENT_KEY = "aidd.telemetry";
/** The previous version asked for nothing of this kind, so nobody was opted in by what it left behind. */
const CONSENT_PREFIX = "2:";
const GRANTING = /^2:(\S+)$/u;
/** What `off` writes. */
export const CONSENT_WITHDRAWN = "off";

/** The key `on` writes for the interval it opened. */
export function consentValue(token: string): string {
  return `${CONSENT_PREFIX}${token}`;
}

/** Only `2:` and a token grants; a bare `2`, `off` or another number grants nothing. */
export function tokenOfKey(value: string | null): string | null {
  return value === null ? null : (value.match(GRANTING)?.[1] ?? null);
}

export type Consent = "granted" | "absent" | "unreadable";

/** `unreadable`: git itself could not answer, neither a yes nor a plain "not asked". */
export type ConsentReading =
  | { readonly kind: "value"; readonly value: string | null }
  | { readonly kind: "unreadable" };

/** `absent`: nothing at the clone's path now, which says nothing of whether it is coming back. `replaced`: another directory is at the path, so the clone never will be. */
export type CloneConsentReading =
  | ConsentReading
  | { readonly kind: "absent" }
  | { readonly kind: "replaced" };

/** Only the key's word: the interval it names in the consent log is what measures. Nothing committed to the work tree is consulted, so a pulled file cannot opt a teammate in. */
export function consentOf(reading: ConsentReading): Consent {
  if (reading.kind === "unreadable") return "unreadable";
  return tokenOfKey(reading.value) === null ? "absent" : "granted";
}

/** A person who writes `off` by hand turned it off too; either way `on` measures it again. */
export function turnedOff(reading: ConsentReading): boolean {
  return keyOf(reading) === CONSENT_WITHDRAWN;
}

/** The token the clone's key grants, `null` when it grants none or was not read. */
export function tokenOf(reading: CloneConsentReading): string | null {
  return tokenOfKey(keyOf(reading));
}

function keyOf(reading: CloneConsentReading): string | null {
  return reading.kind === "value" ? reading.value : null;
}

/** The environment variable that refuses measurement. */
export const MEASUREMENT_SWITCH = "AIDD_TELEMETRY";

/** The switch set to exactly `0` refuses measurement, whatever a clone granted. */
export function measurementRefused(switchValue: string | undefined): boolean {
  return switchValue === "0";
}
