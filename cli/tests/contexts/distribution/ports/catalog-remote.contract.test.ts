import { GitCatalogRemoteAdapter } from "../../../../src/contexts/distribution/infrastructure/publish/git-catalog-remote-adapter.js";
import { FileAdapter } from "../../../../src/shared/infrastructure/file-adapter.js";
import { sandboxGitRunner } from "../../../shared/testing/git-sandbox.builder.js";
import {
  type CatalogRemoteSubject,
  describeCatalogRemoteContract,
} from "../testing/catalog-remote.contract.js";
import { InMemoryCatalogRemote } from "../testing/catalog-remote.fake.js";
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
    remote: new GitCatalogRemoteAdapter(sandboxGitRunner(bare.env)),
    location: bare.path,
    dispose: bare.dispose,
  } satisfies CatalogRemoteSubject;
});
