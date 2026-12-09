/** How far one tool's publication got before it stopped. */
export type PublicationProgress = "started" | "tagged" | "verified";

/** What stopped one tool's publication, and how far it got. It never leaves `PublishMarketplaces`,
 * which reports it per tool. */
export class ToolPublicationFailure extends Error {
  constructor(
    readonly reached: PublicationProgress,
    readonly cause: unknown
  ) {
    super();
  }
}
