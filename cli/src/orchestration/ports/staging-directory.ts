/** A scratch directory that exists until it is disposed. */
export interface StagingDirectory {
  readonly path: string;
  dispose(): Promise<void>;
}

/** Makes a scratch directory of its own on each call. */
export type CreateStagingDirectory = () => Promise<StagingDirectory>;
