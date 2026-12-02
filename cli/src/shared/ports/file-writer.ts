export interface FileWriter {
  writeFile(path: string, content: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  createDirectory(path: string): Promise<void>;
  /** Removes `path` and each parent while empty, never `floor` or what is above it. */
  deleteEmptyDirectories(path: string, floor?: string): Promise<void>;
  deleteDirectory(path: string): Promise<void>;
}

/** Replaces the file at `path` with `content` so a reader never sees it half written. */
export type AtomicWrite = (path: string, content: string) => Promise<void>;

/** A directory of its own under the machine's temporary one, which exists until it is disposed. */
export interface TemporaryDirectory {
  readonly path: string;
  /** Removes the directory and all it holds. */
  dispose(): Promise<void>;
}

/** Makes a temporary directory whose name starts with `prefix`. */
export type MakeTemporaryDirectory = (prefix: string) => Promise<TemporaryDirectory>;
