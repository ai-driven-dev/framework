import { stringify } from "smol-toml";
import { invalidJsonReason } from "../../../shared/domain/describe-error.js";
import type { FileHash } from "../../../shared/domain/file-hash.js";
import { tryParseJson, whenAbsent } from "../../../shared/domain/reading/json-file.js";
import { stripJsonComments } from "../../../shared/domain/reading/jsonc.js";
import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import { JsonParseError } from "../../../shared/domain/shared.error.js";
import type { FileReader } from "../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../shared/ports/file-writer.js";
import type { Logger } from "../../../shared/ports/logger.js";
import { mergeJson } from "../domain/merged-files/merge-json.js";
import type { ConfigMerge, ConfigRead, FileMerger } from "../ports/file-merger.js";
import { readToml, tomlOver } from "./toml-edit.js";

/** Delegates reads and writes to the file port so the context avoids `shared/infrastructure`. */
export class ConfigFileMergerAdapter implements FileReader, FileWriter, FileMerger {
  readonly #configFiles: ReturnType<typeof configFilesOn>;

  constructor(
    private readonly files: FileReader & FileWriter,
    rewrite: JsonRewrite,
    logger: Pick<Logger, "warn">
  ) {
    this.#configFiles = configFilesOn(files, { rewrite, logger });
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

  mergeConfigFile(path: string, content: string, merge: ConfigMerge): Promise<void> {
    return this.#configFiles.merge(path, content, merge);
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
  rewrite(current: string, next: unknown): string;
}

interface TextFiles {
  readFile(path: string): Promise<string>;
  writeFile(path: string, content: string): Promise<void>;
}

const isToml = (path: string): boolean => path.endsWith(".toml");
const BOM = "\uFEFF";

/** What writes a file in its own format: the comment-keeping JSON rewrite, and who is told of a loss. */
interface Writers {
  readonly rewrite: JsonRewrite;
  readonly logger: Pick<Logger, "warn">;
}

function configFilesOn(files: TextFiles, writers: Writers) {
  // An empty file holds nothing of anyone's: it is written as no file would be.
  const current = async (path: string) => {
    const text = await whenAbsent(() => files.readFile(path), null);
    return text?.trim() === "" ? null : text;
  };
  // A byte order mark some editors write is no content: read past, and written back.
  const write = async (path: string, json: string, before: string | null): Promise<void> => {
    const mark = before?.startsWith(BOM) ? BOM : "";
    const current = before?.slice(mark.length) ?? null;
    const next = mark + configFromJson({ path, json, current }, writers);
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
    merge: async (path: string, content: string, merge: ConfigMerge): Promise<void> => {
      const before = await current(path);
      const existing = before === null ? null : configAsJson(path, before);
      await write(path, mergeJson(existing, content, { ...merge, path }), before);
    },
  };
}

function configAsJson(path: string, content: string): string {
  const read = readAsJson(path, content);
  if (!read.ok) throw new JsonParseError(path, read.reason);
  return read.json;
}

function readAsJson(path: string, text: string): ConfigRead {
  const content = text.startsWith(BOM) ? text.slice(BOM.length) : text;
  if (content.trim() === "") return { ok: true, json: "{}" };
  if (isToml(path)) return readToml(content);
  const json = stripJsonComments(content);
  const parsed = tryParseJson(json);
  return parsed.ok ? { ok: true, json } : { ok: false, reason: invalidJsonReason(parsed.error) };
}

function configFromJson(
  { path, json, current }: { path: string; json: string; current: string | null },
  { rewrite, logger }: Writers
): string {
  const read = tryParseJson(json);
  if (!read.ok) throw new JsonParseError(path, invalidJsonReason(read.error));
  const parsed: unknown = read.value;
  const next = asPlainObject(parsed) ?? {};
  if (isToml(path)) {
    return current === null ? stringify(next) : tomlOver({ path, current, next }, logger);
  }
  if (current === null) return json;
  return rewrite.rewrite(current, Array.isArray(parsed) ? parsed : next);
}
