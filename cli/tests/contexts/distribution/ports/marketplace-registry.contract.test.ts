import { mkdtemp, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { InMemoryMarketplaceRegistry } from "../../../shared/testing/in-memory-marketplace-registry.fake.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";
import { describeMarketplaceRegistryContract } from "../testing/marketplace-registry.contract.js";
import { makeRegistryAdapter } from "../testing/registry-adapter.builder.js";

describeMarketplaceRegistryContract("the in-memory registry", async () => ({
  registry: new InMemoryMarketplaceRegistry(),
  projectRoot: "/project",
  otherProjectRoot: "/other",
  dispose: async () => undefined,
}));

describeMarketplaceRegistryContract("MarketplaceRegistryAdapter over a directory", async () => {
  const root = await realpath(await mkdtemp(join(tmpdir(), "aidd-marketplace-registry-")));
  return {
    registry: makeRegistryAdapter(join(root, "config")),
    projectRoot: join(root, "project"),
    otherProjectRoot: join(root, "other"),
    dispose: () => removeTree(root),
  };
});
