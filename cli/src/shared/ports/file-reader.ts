import type { FileHash } from "../domain/file-hash.js";

export interface FileReader {
  readFile(path: string): Promise<string>;
  /** Always separated by `/`: these paths are compared against profile and manifest entries, which use `/` on every platform. */
  listDirectory(path: string): Promise<string[]>;
  fileExists(path: string): Promise<boolean>;
  isDirectory(path: string): Promise<boolean>;
  readFileHash(path: string): Promise<FileHash>;
  listFilesRecursive(dirPath: string): Promise<string[]>;

  /** `access(X_OK)`, never a permission bit: Windows records no execute bit, so `mode & 0o111` would misreport a hook. */
  isExecutable(path: string): Promise<boolean>;

  /** `clean` needs it before deleting a user-scope plugin's files: a prefix match cannot tell a directory that became a symlink, or a `..` in a corrupted manifest entry, from a path that never left its tree; throws `ENOENT` for a missing path. */
  realpath(path: string): Promise<string>;

  readFileIfReadable(path: string): Promise<string | undefined>;

  realpathIfResolvable(path: string): Promise<string | undefined>;
}
