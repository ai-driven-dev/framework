import type { NotStoredReason } from "../contract/repository-resolution.js";
import type { UsageRecord } from "../contract/usage-record.js";
import type { DirectoryOutcome } from "../domain/resolution/resolution-judgement.js";
import {
  dayOf,
  isRequestless,
  requestlessCallOf,
  type StoredUsage,
} from "../domain/stored-usage.js";
import type { LeftOutEntry } from "../ports/usage-ledger.js";
import type { ReadUsageResult } from "./read-usage.use-case.js";
import type { ResolutionRun } from "./resolution-run.js";

export const NOT_STORED: Readonly<Record<NotStoredReason, number>> = {
  "outside-repo": 0,
  "never-seen-alive": 0,
  "no-consent": 0,
  "consent-closed": 0,
  "unreadable-consent": 0,
  "no-cwd": 0,
  undated: 0,
};

/** What one ingest decided about the calls it read, before anything is kept. */
export interface Verdicts {
  readonly notStored: Record<NotStoredReason, number>;
  readonly toStore: StoredUsage[];
  /** Kept only of a clone that consents, at the thing's own time or, with none, now. */
  readonly leftOut: LeftOutEntry[];
  /** A hold that could never end (no clone known to consent, a consent log damaged until `forget`) is not taken. */
  readonly held: Set<string>;
  /** The root of each repository a call was stored for, alive now. */
  readonly live: Map<string, string>;
}

type Skipped = Extract<DirectoryOutcome, { skipped: NotStoredReason }>;

interface JudgedCall {
  readonly record: UsageRecord;
  readonly path: string;
  readonly outcome: DirectoryOutcome;
}

export async function judgeReading(
  resolver: ResolutionRun,
  reading: ReadUsageResult
): Promise<Verdicts> {
  const verdicts: Verdicts = {
    notStored: { ...NOT_STORED },
    toStore: [],
    leftOut: [],
    held: new Set(),
    live: new Map(),
  };
  await judgeDropped(resolver, verdicts, reading.dropped);
  for (const { record, path } of reading.calls) {
    const outcome = await outcomeOf(resolver, record);
    await judgeCall(resolver, verdicts, { record, path, outcome });
  }
  return verdicts;
}

async function judgeDropped(
  resolver: ResolutionRun,
  verdicts: Verdicts,
  dropped: ReadUsageResult["dropped"]
): Promise<void> {
  for (const { line, cwd, at, path } of dropped) {
    const named = at ?? resolver.now;
    const when = dayOf(named) === null ? resolver.now : named;
    const outcome = await resolver.resolve(cwd, when);
    holdIfUnreadable(verdicts, outcome, path);
    if ("stored" in outcome) verdicts.leftOut.push({ reason: "unrecognised", of: line });
  }
}

async function judgeCall(
  resolver: ResolutionRun,
  verdicts: Verdicts,
  call: JudgedCall
): Promise<void> {
  const { record, outcome } = call;
  if ("skipped" in outcome) return judgeSkipped(resolver, verdicts, { ...call, outcome });
  if (isRequestless(record)) {
    verdicts.leftOut.push({ reason: "requestless", of: requestlessCallOf(record) });
    return;
  }
  verdicts.toStore.push({ ...record, repository_id: outcome.stored.repository_id });
  if (outcome.live) verdicts.live.set(outcome.stored.repository_id, outcome.stored.root);
}

/** A call with no time is measured where it was made, so that what it cost is still said. */
async function judgeSkipped(
  resolver: ResolutionRun,
  verdicts: Verdicts,
  { record, path, outcome }: JudgedCall & { readonly outcome: Skipped }
): Promise<void> {
  verdicts.notStored[outcome.skipped] += 1;
  holdIfUnreadable(verdicts, outcome, path);
  if (outcome.skipped !== "undated" || record.cwd === null) return;
  const measured = await resolver.resolve(record.cwd, resolver.now);
  holdIfUnreadable(verdicts, measured, path);
  if ("stored" in measured) {
    verdicts.leftOut.push({ reason: "undated", of: `${record.tool}\u0000${record.key}` });
  }
}

function holdIfUnreadable(verdicts: Verdicts, outcome: DirectoryOutcome, path: string): void {
  if (outcome.mayConsent) verdicts.held.add(path);
}

/** A call with no time has no day to be kept in; one with no directory has no repository. */
async function outcomeOf(resolver: ResolutionRun, record: UsageRecord): Promise<DirectoryOutcome> {
  if (dayOf(record.at) === null) return { skipped: "undated" };
  if (record.cwd === null) return { skipped: "no-cwd" };
  return resolver.resolve(record.cwd, record.at);
}
