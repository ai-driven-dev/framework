import { userConfigDir } from "../../../../src/composition/user-config-dir.js";
import { MarketplaceRegistryAdapter } from "../../../../src/contexts/distribution/infrastructure/marketplace-registry-adapter.js";
import { atomicWriteFile } from "../../../../src/shared/infrastructure/atomic-write.js";

/** Without a directory it follows the environment, as the composition does. */
export function makeRegistryAdapter(configDir?: string): MarketplaceRegistryAdapter {
  return new MarketplaceRegistryAdapter(
    configDir === undefined ? userConfigDir : () => configDir,
    atomicWriteFile
  );
}
