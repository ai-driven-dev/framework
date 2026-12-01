import type { PublishMarketplacesResult } from "../../../orchestration/marketplace/publish/publish-marketplaces.use-case.js";
import { render } from "../../errors/error-translator.presenter.js";
import type { Output } from "../../terminal/output.model.js";

const FAILED_AT = {
  started: "failed",
  built: "failed",
  tagged: "tagged, not verified",
  verified: "verified, not served",
} as const;

/** One line per tool, how far a failed one got, and a summary; the run exits 1 when any failed. */
export function printPublication(
  output: Output,
  release: string,
  { tools, failedCount }: PublishMarketplacesResult
): void {
  for (const entry of tools) {
    if (entry.status === "failed") {
      output.error(`${entry.tool}: ${FAILED_AT[entry.reached]}: ${render(entry.error)}`);
    } else if (entry.status === "stale") {
      output.print(`${entry.tool}: a newer release is already served, left in place`);
    } else {
      output.print(`${entry.tool}: ${release} served`);
    }
  }
  if (failedCount > 0) {
    output.error(`${failedCount} of ${tools.length} tools were not published.`);
    output.exit(1);
  }
  output.success(`Published ${release} for ${tools.length} tools.`);
}
