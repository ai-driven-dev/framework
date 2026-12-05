export interface PrivateStorage {
  /** Exists, and no one else can enter it. */
  ensureDirectory(path: string): Promise<void>;
  /** Atomic: a reader sees the old or the new content, never half. */
  replace(path: string, content: string): Promise<void>;
  /** `undefined` when absent or unreadable alike. */
  read(path: string): Promise<string | undefined>;
  /** On a line of its own, even when a crash left the file without its last newline. */
  append(path: string, content: string): Promise<void>;
}
