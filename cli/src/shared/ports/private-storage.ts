export interface PrivateStorage {
  ensureDirectory(path: string): Promise<void>;
  /** Never half of either. */
  replace(path: string, content: string): Promise<void>;
  read(path: string): Promise<string | undefined>;
  /** Even when a crash left the file without its last newline. */
  append(path: string, content: string): Promise<void>;
}
