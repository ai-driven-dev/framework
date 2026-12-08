/** Two AIDD runs on one machine never interleave their writes. */
export interface Lock {
  withExclusiveAccess<T>(action: () => Promise<T>): Promise<T>;
}
