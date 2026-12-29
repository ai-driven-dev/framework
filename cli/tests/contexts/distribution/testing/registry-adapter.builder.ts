import { MarketplaceRegistryAdapter } from "../../../../src/contexts/distribution/infrastructure/marketplace-registry-adapter.js";
import { atomicWriteFile } from "../../../../src/shared/infrastructure/atomic-write.js";
import { ambientUserConfigDir } from "../../../shared/testing/ambient-machine.builder.js";

/** Without a directory it follows the environment, as the composition does. */
export function makeRegistryAdapter(configDir?: string): MarketplaceRegistryAdapter {
  return new MarketplaceRegistryAdapter(
    configDir === undefined ? ambientUserConfigDir : () => configDir,
    atomicWriteFile
  );
}
