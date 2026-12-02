/** Apart from the ledger's lock: a declaration must never wait for an ingest holding the ledger while it reads transcripts. */
export interface BindingsLock {
  /** Runs `work` while no other process writes the bindings. Not re-entrant. */
  exclusively<T>(work: () => Promise<T>): Promise<T>;
}
