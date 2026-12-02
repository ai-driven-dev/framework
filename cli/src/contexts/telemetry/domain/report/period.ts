import type { Period, PeriodOutcome } from "../../contract/period.js";

const DAY_MS = 86_400_000;

/** A day past four-digit years comes out in a shape no `YYYY-MM-DD` test accepts. */
export function shiftDay(day: string, days: number): string {
  return utcDay(shifted(day, days));
}

function utcDay(at: Date): string {
  return at.toISOString().slice(0, 10);
}

/** The instant `days` after a `YYYY-MM-DD` day: an invalid date past what a date can hold. */
function shifted(day: string, days: number): Date {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + days * DAY_MS);
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The UTC day of an instant, `YYYY-MM-DD`. */
export function dayOf(at: string): string {
  return utcDay(new Date(at));
}

export function inPeriod(at: string, period: Period): boolean {
  const day = dayOf(at);
  return (period.from === null || day >= period.from) && (period.to === null || day <= period.to);
}

function shift(day: string, days: number): string | null {
  const at = shifted(day, days);
  if (Number.isNaN(at.getTime())) return null;
  const text = utcDay(at);
  return DAY.test(text) ? text : null;
}

/** One day on each side: copies of one call were observed less than a day apart (widest spread 0.3 h over 262,631 real keys), so a call with a copy in the period has all of them in the window; outside it only an unbounded read folds every copy. */
export function windowOf(period: Period): ((day: string) => boolean) | undefined {
  if (period.from === null && period.to === null) return undefined;
  const first = period.from === null ? null : shift(period.from, -1);
  const last = period.to === null ? null : shift(period.to, 1);
  return (day) => (first === null || day >= first) && (last === null || day <= last);
}

function isCalendarDay(text: string): boolean {
  const instant = Date.parse(`${text}T00:00:00.000Z`);
  return (
    DAY.test(text) && !Number.isNaN(instant) && dayOf(new Date(instant).toISOString()) === text
  );
}

type AskedPeriod = { readonly from?: string; readonly to?: string; readonly days?: string };

/** The last n UTC days ending today. */
function lastDays(asked: AskedPeriod & { readonly days: string }, now: Date): PeriodOutcome {
  if (asked.from !== undefined || asked.to !== undefined) {
    return { ok: false, message: "--days cannot be combined with --from or --to." };
  }
  const days = /^[1-9]\d*$/.test(asked.days) ? Number(asked.days) : 0;
  if (days === 0) return { ok: false, message: "--days takes a positive whole number." };
  const today = dayOf(now.toISOString());
  const first = shift(today, 1 - days);
  if (first === null) {
    return { ok: false, message: "--days reaches before the year 0000: give fewer days." };
  }
  return { ok: true, period: { from: first, to: today } };
}

/** The calendar days `from` and `to`, each optional, in order. */
function calendarRange(asked: AskedPeriod): PeriodOutcome {
  for (const [flag, value] of [
    ["--from", asked.from],
    ["--to", asked.to],
  ] as const) {
    if (value !== undefined && !isCalendarDay(value)) {
      return { ok: false, message: `${flag} takes a day as YYYY-MM-DD.` };
    }
  }
  const { from = null, to = null } = asked;
  // A limit: `null > day` is false as well, so the null checks only narrow for the compiler.
  if (from !== null && to !== null && from > to) {
    return { ok: false, message: "--from is after --to." };
  }
  return { ok: true, period: { from, to } };
}

export function periodOf(asked: AskedPeriod, now: Date): PeriodOutcome {
  return asked.days === undefined
    ? calendarRange(asked)
    : lastDays({ ...asked, days: asked.days }, now);
}
