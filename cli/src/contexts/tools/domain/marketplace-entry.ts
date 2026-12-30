import type { MarketplaceSettingsInput } from "../contract/tool-vocabulary.js";

/** These tools take only a local directory or GitHub repository; any other source gets no entry. */
/** Its plugins then stay out of the enabled-plugins map, never keyed to an unresolvable source. */
export function declaresSharedMarketplace({ source }: MarketplaceSettingsInput): boolean {
  return source.kind === "local" || source.kind === "github";
}
