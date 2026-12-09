/** Apart from the ledger's lock: a declaration never waits for an ingest reading transcripts. */
export interface BindingsLock {
  /** Runs `work` while no other process writes the bindings. Not re-entrant. */
  exclusively<T>(work: () => Promise<T>): Promise<T>;
}
