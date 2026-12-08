import type { FileHash } from "../domain/file-hash.js";

export interface FileReader {
  readFile(path: string): Promise<string>;
  /** Recursive, `/`-separated: compared against profile and manifest entries, which use `/`. */
  listDirectory(path: string): Promise<string[]>;
  fileExists(path: string): Promise<boolean>;
  isDirectory(path: string): Promise<boolean>;
  readFileHash(path: string): Promise<FileHash>;
  /** Empty for a missing directory. */
  listFilesRecursive(dirPath: string): Promise<string[]>;

  /** `access(X_OK)`, never a mode bit: Windows has no execute bit, so `& 0o111` misreports. */
  isExecutable(path: string): Promise<boolean>;

  /** Needed before deleting a user-scope plugin's files; throws `ENOENT` for a missing path. */
  realpath(path: string): Promise<string>;

  readFileIfReadable(path: string): Promise<string | undefined>;

  realpathIfResolvable(path: string): Promise<string | undefined>;
}
