import type { LeftOutReason } from "../contract/repository-resolution.js";
import type { StoredUsage } from "../domain/stored-usage.js";
import type { TranscriptPosition } from "../domain/transcript-position.js";

/** A partition is a day, named `YYYY-MM-DD`. */
export interface LoadedLedger {
  /** One record per `(tool, key)` across every partition read. */
  readonly records: readonly StoredUsage[];
  /** Lines that were not records. Saving keeps them: another version may have written them. */
  readonly skippedLines: number;
  /** The partitions read that held one: saving them puts them in canonical order. */
  readonly damaged: ReadonlySet<string>;
  /** Partitions holding a call twice, or one another partition read holds: saving settles them. */
  readonly unsettled: ReadonlySet<string>;
}

/** One thing left out, named by what it is: a call by its tool and key, a line by its text. */
export interface LeftOutEntry {
  readonly reason: LeftOutReason;
  readonly of: string;
}

/** Each thing is kept once, as a hash: never a key or a line in clear. */
export interface LeftOutStore {
  /** Adds these; one already held is not added again. */
  add(entries: readonly LeftOutEntry[]): Promise<void>;
  /** How many are held, by reason. */
  counts(): Promise<Readonly<Record<LeftOutReason, number>>>;
}

export interface UsageLedger {
  readonly leftOut: LeftOutStore;
  /** Runs `work` while no other process writes the ledger. */
  exclusively<T>(work: () => Promise<T>): Promise<T>;
  /** What a load costs is the partitions on disk, never how many days the test holds. */
  load(holds?: (day: string) => boolean): Promise<LoadedLedger>;
  /** Without `partitions`, the ledger holds exactly `records`: every other partition goes. */
  /** No other partition is read: the caller vouches for the rest. A non-record line is kept. */
  save(records: readonly StoredUsage[], partitions?: ReadonlySet<string>): Promise<void>;
  positions(): Promise<ReadonlyMap<string, TranscriptPosition>>;
  savePositions(positions: ReadonlyMap<string, TranscriptPosition>): Promise<void>;
}
