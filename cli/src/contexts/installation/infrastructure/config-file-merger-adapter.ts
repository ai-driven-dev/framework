import { isDeepStrictEqual } from "node:util";
import { parse, stringify } from "smol-toml";
import { errorMessage, invalidJsonReason } from "../../../shared/domain/describe-error.js";
import type { FileHash } from "../../../shared/domain/file-hash.js";
import { type MergeStrategy, mergeJson } from "../../../shared/domain/merge.js";
import { tryParseJson, whenAbsent } from "../../../shared/domain/reading/json-file.js";
import { stripJsonComments } from "../../../shared/domain/reading/jsonc.js";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import { JsonParseError } from "../../../shared/domain/shared.error.js";
import type { FileReader } from "../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../shared/ports/file-writer.js";
import type { ConfigRead, FileMerger } from "../ports/file-merger.js";
import { itemsOver } from "./json-list-edit.js";
import { editTopLevel } from "./toml-top-level-edit.js";

/** Delegates reads and writes to the file port so the context avoids `shared/infrastructure`. */
export class ConfigFileMergerAdapter implements FileReader, FileWriter, FileMerger {
  readonly #configFiles: ReturnType<typeof configFilesOn>;

  constructor(
    private readonly files: FileReader & FileWriter,
    rewrite: JsonRewrite
  ) {
    this.#configFiles = configFilesOn(files, rewrite);
  }

  readFile(path: string): Promise<string> {
    return this.files.readFile(path);
  }
  listDirectory(path: string): Promise<string[]> {
    return this.files.listDirectory(path);
  }
  fileExists(path: string): Promise<boolean> {
    return this.files.fileExists(path);
  }
  readFileHash(path: string): Promise<FileHash> {
    return this.files.readFileHash(path);
  }
  listFilesRecursive(dirPath: string): Promise<string[]> {
    return this.files.listFilesRecursive(dirPath);
  }
  isDirectory(path: string): Promise<boolean> {
    return this.files.isDirectory(path);
  }
  isExecutable(path: string): Promise<boolean> {
    return this.files.isExecutable(path);
  }
  realpath(path: string): Promise<string> {
    return this.files.realpath(path);
  }
  readFileIfReadable(path: string): Promise<string | undefined> {
    return this.files.readFileIfReadable(path);
  }
  realpathIfResolvable(path: string): Promise<string | undefined> {
    return this.files.realpathIfResolvable(path);
  }
  writeFile(path: string, content: string): Promise<void> {
    return this.files.writeFile(path, content);
  }
  deleteFile(path: string): Promise<void> {
    return this.files.deleteFile(path);
  }
  createDirectory(path: string): Promise<void> {
    return this.files.createDirectory(path);
  }
  deleteEmptyDirectories(path: string, floor?: string): Promise<void> {
    return this.files.deleteEmptyDirectories(path, floor);
  }
  deleteDirectory(path: string): Promise<void> {
    return this.files.deleteDirectory(path);
  }

  mergeConfigFile(path: string, content: string, strategy: MergeStrategy): Promise<void> {
    return this.#configFiles.merge(path, content, strategy);
  }
  readConfigFile(path: string): Promise<string> {
    return this.#configFiles.read(path);
  }
  inspectConfigFile(path: string): Promise<ConfigRead> {
    return this.#configFiles.inspect(path);
  }
  writeConfigFile(path: string, json: string): Promise<void> {
    return this.#configFiles.write(path, json);
  }
  writeConfigText(path: string, content: string): Promise<void> {
    return this.#configFiles.writeText(path, content);
  }
}

/** Writes `next` over `current`, touching only what differs so a person's comments stay. */
export interface JsonRewrite {
  rewrite(current: string, next: Record<string, unknown>): string;
}

interface TextFiles {
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
}

const isToml = (path: string): boolean => path.endsWith(".toml");

/** A config file read and written as the JSON the merge works on, in the format its extension names. */
function configFilesOn(files: TextFiles, rewrite: JsonRewrite) {
  const current = (path: string) => whenAbsent(() => files.readFile(path), null);
  const write = async (path: string, json: string, before: string | null): Promise<void> => {
    const next = configFromJson({ path, json, current: before }, rewrite);
    if (next !== before) await files.writeFile(path, next);
  };
  return {
    read: async (path: string): Promise<string> => configAsJson(path, await files.readFile(path)),
    inspect: async (path: string): Promise<ConfigRead> =>
      readAsJson(path, await files.readFile(path)),
    write: async (path: string, json: string): Promise<void> =>
      write(path, json, await current(path)),
    writeText: async (path: string, content: string): Promise<void> =>
      write(path, configAsJson(path, content), await current(path)),
    merge: async (path: string, content: string, strategy: MergeStrategy): Promise<void> => {
      const before = await current(path);
      const existing = before === null ? null : configAsJson(path, before);
      await write(path, mergeJson(existing, content, { strategy, path }), before);
    },
  };
}

function configAsJson(path: string, content: string): string {
  const read = readAsJson(path, content);
  if (!read.ok) throw new JsonParseError(path, read.reason);
  return read.json;
}

function readAsJson(path: string, content: string): ConfigRead {
  if (isToml(path)) return readToml(content);
  const json = stripJsonComments(content);
  const parsed = tryParseJson(json);
  return parsed.ok ? { ok: true, json } : { ok: false, reason: invalidJsonReason(parsed.error) };
}

function configFromJson(
  { path, json, current }: { path: string; json: string; current: string | null },
  rewrite: JsonRewrite
): string {
  const parsed: unknown = JSON.parse(json);
  const next = asPlainObject(parsed) ?? {};
  if (isToml(path)) return current === null ? stringify(next) : tomlOver(path, current, next);
  if (current === null) return json;
  return Array.isArray(parsed) ? itemsOver(current, parsed) : rewrite.rewrite(current, next);
}

/**
 * Untouched when it already holds `next`, else edited line by line. Limit: a key changed inside a
 * table the file holds rewrites it without its comments; aidd ships none (bundled-config-assets).
 */
function tomlOver(path: string, current: string, next: Record<string, unknown>): string {
  if (holds(path, current, next)) return current;
  const before = asPlainObject(JSON.parse(configAsJson(path, current))) ?? {};
  const edited = editTopLevel(current, before, next);
  return edited !== null && holds(path, edited, next) ? edited : stringify(next);
}

function holds(path: string, text: string, settings: Record<string, unknown>): boolean {
  const read = readAsJson(path, text);
  return read.ok && isDeepStrictEqual(JSON.parse(read.json), settings);
}

function readToml(content: string): ConfigRead {
  try {
    return { ok: true, json: JSON.stringify(parse(content)) };
  } catch (error) {
    return { ok: false, reason: `not valid TOML (${errorMessage(error)})` };
  }
}
