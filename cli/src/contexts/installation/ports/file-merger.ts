import type { MergeStrategy } from "../../../shared/domain/merge.js";

/** A config file as the JSON it holds, or why it cannot be read as such. */
export type ConfigRead =
  | { readonly ok: true; readonly json: string }
  | { readonly ok: false; readonly reason: string };

/** A config file worked on as JSON, kept on disk in the format its extension names. */
export interface FileMerger {
  mergeConfigFile(path: string, content: string, strategy: MergeStrategy): Promise<void>;
  /** Refuses a file that does not parse, naming it. */
  readConfigFile(path: string): Promise<string>;
  /** Reports a file that does not parse instead of refusing it. */
  inspectConfigFile(path: string): Promise<ConfigRead>;
  /** Writes nothing when the file already holds `json`, so an untouched file stays byte-identical. */
  writeConfigFile(path: string, json: string): Promise<void>;
  /** Writes `content`, already in the file's own format, keeping what it can of what is there. */
  writeConfigText(path: string, content: string): Promise<void>;
}
