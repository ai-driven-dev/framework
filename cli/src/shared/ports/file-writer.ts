export interface FileWriter {
  writeFile(path: string, content: string): Promise<void>;
  deleteFile(path: string): Promise<void>;
  createDirectory(path: string): Promise<void>;
  deleteEmptyDirectories(path: string, floor?: string): Promise<void>;
  deleteDirectory(path: string): Promise<void>;
}

/** A reader never sees it half written. */
export type AtomicWrite = (path: string, content: string) => Promise<void>;
