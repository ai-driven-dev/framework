import { resolve } from "node:path";
import { asPlainObject } from "../../../../shared/domain/reading/plain-object.js";
import type { FileReader } from "../../../../shared/ports/file-reader.js";
import type { FileMerger } from "../../ports/file-merger.js";

/** What TrackedSharedSettings is built from. */
export interface TrackedSharedSettingsDeps {
  readonly fs: FileReader & FileMerger;
}

export interface TrackedSharedSettings {
  read(projectRoot: string, path: string): Promise<Record<string, unknown>>;
  /** For a caller that writes nothing when no entry of its own exists: malformed is no warning. */
  readQuietly(projectRoot: string, path: string): Promise<Record<string, unknown>>;
  write(projectRoot: string, path: string, json: Record<string, unknown>): Promise<void>;
}

/** `{}` when the file is absent or holds no object; a file that does not parse is refused by name. */
async function readSettings(
  { fs }: TrackedSharedSettingsDeps,
  projectRoot: string,
  path: string
): Promise<Record<string, unknown>> {
  const absPath = resolve(projectRoot, path);
  if (!(await fs.fileExists(absPath))) return {};
  return asPlainObject(JSON.parse(await fs.readConfigFile(absPath))) ?? {};
}

async function readSettingsQuietly(
  { fs }: TrackedSharedSettingsDeps,
  projectRoot: string,
  path: string
): Promise<Record<string, unknown>> {
  const absPath = resolve(projectRoot, path);
  if (!(await fs.fileExists(absPath))) return {};
  const read = await fs.inspectConfigFile(absPath);
  return (read.ok ? asPlainObject(JSON.parse(read.json)) : null) ?? {};
}

export function trackedSharedSettings(deps: TrackedSharedSettingsDeps): TrackedSharedSettings {
  return {
    read: (projectRoot, path) => readSettings(deps, projectRoot, path),
    readQuietly: (projectRoot, path) => readSettingsQuietly(deps, projectRoot, path),
    write: (projectRoot, path, json) =>
      deps.fs.writeConfigFile(resolve(projectRoot, path), JSON.stringify(json, null, 2)),
  };
}
