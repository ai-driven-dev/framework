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
  /** `null`: the file shrank while it was read, so its lines may be spliced from two versions: not counted, and the file is read again. */
  readonly position: TranscriptPosition | null;
  /** The file was not the one the position described, so its lines start at its beginning. */
  readonly restarted: boolean;
  /** Last written before `writtenFrom`: not read, and its position is its end. */
  readonly skipped: boolean;
  readonly unrecognised?: readonly string[];
  /** `null` when it is gone: how far back the tool still keeps its transcripts, since it deletes one by its last write. */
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
  /** Only the format that wrote it reads it; absent, the context the line was decoded with stands. */
  readonly context?: unknown;
}

export interface UsageSource {
  /** Every transcript the tool keeps, set-asides and sub-agents included. */
  list(): Promise<TranscriptListing>;
  /** One at a time so a long transcript is never held whole; an unterminated last line is left for next time. Earlier lines may be handed as not `counted`: they only build the context. */
  read(request: TranscriptRequest, each: EachTranscriptLine): Promise<TranscriptRead>;
  decode(line: string, context?: unknown): LineUsage;
}
