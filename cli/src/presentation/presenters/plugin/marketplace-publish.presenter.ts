import type { PublishMarketplacesResult } from "../../../orchestration/marketplace/publish/publish-marketplaces.use-case.js";
import { render } from "../../errors/error-translator.presenter.js";
import type { Output } from "../../terminal/output.model.js";

const FAILED_AT = {
  started: "failed",
  built: "failed",
  tagged: "tagged, not verified",
  verified: "verified, not served",
} as const;

type Publication = PublishMarketplacesResult["tools"][number];

function failureLine(entry: Extract<Publication, { status: "failed" }>): string {
  return `${entry.tool}: ${FAILED_AT[entry.reached]}: ${render(entry.error)}`;
}

function servedLine(entry: Exclude<Publication, { status: "failed" }>, release: string): string {
  if (entry.status === "stale")
    return `${entry.tool}: a newer release is already served, left in place`;
  if (entry.status === "current")
    return `${entry.tool}: ${release} was already served, nothing changed`;
  return `${entry.tool}: ${release} served`;
}

/** One line per tool, how far a failed one got, and a summary; the run exits 1 when any failed. */
export function printPublication(
  output: Output,
  release: string,
  { tools, failedCount }: PublishMarketplacesResult
): void {
  for (const entry of tools) {
    if (entry.status === "failed") output.error(failureLine(entry));
    else output.print(servedLine(entry, release));
  }
  if (failedCount > 0) {
    output.error(`${failedCount} of ${tools.length} tools were not published.`);
    output.exit(1);
  }
  const count = (status: string) => tools.filter((entry) => entry.status === status).length;
  const parts = [
    [count("advanced"), "published"],
    [count("current"), "already published"],
    [count("stale"), "left on a newer release"],
  ].filter(([n]) => n !== 0);
  output.success(`Release ${release}: ${parts.map(([n, words]) => `${n} ${words}`).join(", ")}.`);
}
