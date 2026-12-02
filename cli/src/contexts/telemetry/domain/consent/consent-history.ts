import { plainObjectIn } from "../../../../shared/domain/reading/plain-object.js";
import { hasOnly, isInstant } from "../read-back.js";
import { type CloneIdentity, cloneKey, parseCloneIdentity } from "./clone-identity.js";

/** `at` is ISO-8601 UTC. */
export type ConsentEvent =
  | {
      readonly kind: "open";
      readonly token: string;
      readonly clone: CloneIdentity;
      readonly at: string;
    }
  | { readonly kind: "close"; readonly token: string; readonly at: string };

/** `from` included, `to` excluded, `null` while it lasts. */
export interface ConsentInterval {
  readonly token: string;
  readonly clone: CloneIdentity;
  readonly from: number;
  readonly to: number | null;
}

/** `damaged`: a line was not exactly an event, so nothing is stored for any clone. */
export interface ConsentRecords {
  readonly events: readonly ConsentEvent[];
  readonly damaged: boolean;
}

/** The event that opens an interval for a clone at `at`, named by `token`. */
export function openEvent(clone: CloneIdentity, token: string, at: Date): ConsentEvent {
  return { kind: "open", token, clone, at: at.toISOString() };
}

/** The event that closes the interval named by `token` at `at`. */
export function closeEvent(token: string, at: Date): ConsentEvent {
  return { kind: "close", token, at: at.toISOString() };
}

export function renderConsentEvent(event: ConsentEvent): string {
  return event.kind === "open"
    ? JSON.stringify({ token: event.token, clone: event.clone, open: event.at })
    : JSON.stringify({ token: event.token, close: event.at });
}

function openEventOf(object: Record<string, unknown>, token: string): ConsentEvent | null {
  const clone = parseCloneIdentity(object.clone);
  const at = object.open;
  return clone === null || !isInstant(at) ? null : { kind: "open", token, clone, at };
}

function closeEventOf(object: Record<string, unknown>, token: string): ConsentEvent | null {
  const at = object.close;
  return isInstant(at) ? { kind: "close", token, at } : null;
}

/** A line that is not exactly an event is `null`, never guessed at. */
export function parseConsentEvent(line: string): ConsentEvent | null {
  const object = plainObjectIn(line);
  if (object === null) return null;
  const { token } = object;
  if (typeof token !== "string" || !/^\S+$/u.test(token)) return null;
  if (hasOnly(object, ["token", "clone", "open"])) return openEventOf(object, token);
  if (hasOnly(object, ["token", "close"])) return closeEventOf(object, token);
  return null;
}

/** An unterminated last line is a write a crash cut short or one still in flight: ignored whole, even when it would parse. */
export function parseConsentRecords(text: string | null): ConsentRecords {
  const events: ConsentEvent[] = [];
  let damaged = false;
  const terminated = text?.split("\n").slice(0, -1) ?? [];
  for (const line of terminated) {
    if (line.trim() === "") continue;
    const event = parseConsentEvent(line);
    if (event === null) damaged = true;
    else events.push(event);
  }
  return { events, damaged };
}

/** A token closed more than once ends at the earliest: several processes append, so line order says nothing about event order. */
export function foldConsent(events: readonly ConsentEvent[]): ConsentInterval[] {
  const closes = earliestCloses(events);
  const intervals = new Map<string, ConsentInterval>();
  for (const event of events) {
    if (event.kind !== "open" || intervals.has(event.token)) continue;
    intervals.set(event.token, {
      token: event.token,
      clone: event.clone,
      from: Date.parse(event.at),
      to: closes.get(event.token) ?? null,
    });
  }
  return [...intervals.values()];
}

function earliestCloses(events: readonly ConsentEvent[]): Map<string, number> {
  const closes = new Map<string, number>();
  for (const event of events) {
    if (event.kind !== "close") continue;
    const at = Date.parse(event.at);
    closes.set(event.token, Math.min(at, closes.get(event.token) ?? at));
  }
  return closes;
}

export function isOpen(interval: ConsentInterval): boolean {
  return interval.to === null;
}

/** `on` at T covers a call at T, `off` at T does not. */
export function covers(
  intervals: readonly ConsentInterval[],
  clone: CloneIdentity,
  at: number
): boolean {
  const key = cloneKey(clone);
  return intervals.some(
    (interval) =>
      cloneKey(interval.clone) === key &&
      interval.from <= at &&
      (interval.to === null || at < interval.to)
  );
}
