import type {
  BuiltMarketplaceEnsurer,
  EnsureBuiltMarketplaceRequest,
} from "../../../src/contexts/installation/contract/built-marketplace.js";
/** A deterministic per-target built dir, without disk I/O. */
export function fakeEnsureBuiltMarketplace(
  builtDirFor: (target: string) => string = (target) => `/built/${target}`
): BuiltMarketplaceEnsurer {
  return {
    execute: async (options: EnsureBuiltMarketplaceRequest) => ({
      builtDir: builtDirFor(options.target),
      version: "test",
      rebuilt: true,
    }),
  };
}
