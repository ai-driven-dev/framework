import type { UsageRecord } from "../contract/usage-record.js";
import type { EachTranscriptLine } from "../domain/transcript/line-splitter.js";
import type { LineNames, TranscriptPosition } from "../domain/transcript-position.js";

/** `writtenFrom`: a file last written before this instant, in milliseconds, is not read. */
export interface TranscriptRequest {
  readonly path: string;
  readonly since: TranscriptPosition | null;
  readonly writtenFrom: number;
}

export interface TranscriptRead {
  /** `null`: the file shrank while read, so it may be spliced: not counted, read again. */
  readonly position: TranscriptPosition | null;
  /** The file was not the one the position described, so its lines start at its beginning. */
  readonly restarted: boolean;
  /** Last written before `writtenFrom`: not read, and its position is its end. */
  readonly skipped: boolean;
  readonly unrecognised?: readonly string[];
  /** `null` when gone: how far back the tool keeps transcripts, deleting by last write. */
  readonly modifiedAt: number | null;
  /** The read failed: its lines are discarded and its position kept (`position` is `null`). */
  readonly unreadable?: string;
}

export interface TranscriptListing {
  readonly paths: readonly string[];
  readonly unreadable: readonly string[];
}

export interface LineUsage {
  readonly records: readonly UsageRecord[];
  readonly unrecognised: readonly string[];
  /** For a line that is no usage line: the directory and time it names, when it names any. */
  readonly named?: LineNames;
  /** Only the format that wrote it reads it; absent, the context it was decoded with stands. */
  readonly context?: unknown;
}

export interface UsageSource {
  /** Every transcript the tool keeps, set-asides and sub-agents included. */
  list(): Promise<TranscriptListing>;
  /** One at a time, so a transcript is never held whole; earlier lines may be `counted: false`. */
  /** An unterminated last line is never handed on; a plain file keeps it for next time. */
  read(request: TranscriptRequest, each: EachTranscriptLine): Promise<TranscriptRead>;
  decode(line: string, context?: unknown): LineUsage;
}
