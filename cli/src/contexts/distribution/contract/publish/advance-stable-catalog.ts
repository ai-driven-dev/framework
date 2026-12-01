export interface AdvanceStableCatalogRequest {
  readonly remote: string;
  /** The id of the tool: it names the tag family and the stable branch of its catalog. */
  readonly tool: string;
  readonly version: string;
}

export interface AdvanceStableCatalogResult {
  readonly outcome: "advanced" | "current" | "stale";
}
