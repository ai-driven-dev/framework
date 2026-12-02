export interface PrivateStorage {
  ensureDirectory(path: string): Promise<void>;
  /** Atomic: a reader sees the old or the new content, never half. */
  replace(path: string, content: string): Promise<void>;
  read(path: string): Promise<string | undefined>;
  /** Even when a crash left the file without its last newline. */
  append(path: string, content: string): Promise<void>;
}
