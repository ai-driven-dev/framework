import { FileAdapter } from "../../../../src/shared/infrastructure/file-adapter.js";
import { sandboxGitRunner } from "../../../shared/testing/git-sandbox.builder.js";
import {
  type CatalogRemoteSubject,
  describeCatalogRemoteContract,
} from "../testing/catalog-remote.contract.js";
import { InMemoryCatalogRemote } from "../testing/catalog-remote.fake.js";
import { aGitCatalogRemote } from "../testing/git-catalog-remote.builder.js";
import { aBareRemote } from "../testing/git-remote.builder.js";

describeCatalogRemoteContract("by the fake", async () => {
  return {
    remote: new InMemoryCatalogRemote(new FileAdapter()),
    location: "memory://marketplaces",
    dispose: async () => {},
  } satisfies CatalogRemoteSubject;
});

describeCatalogRemoteContract("by the git adapter over a bare repository", async () => {
  const bare = await aBareRemote();
  return {
    remote: aGitCatalogRemote(sandboxGitRunner(bare.env)),
    location: bare.path,
    dispose: bare.dispose,
  } satisfies CatalogRemoteSubject;
});
