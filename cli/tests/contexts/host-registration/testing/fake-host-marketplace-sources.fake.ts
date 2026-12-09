import type { NativeMarketplaceSource } from "../../../../src/contexts/host-registration/domain/record/native-marketplace-source.js";
import type { NativeMarketplaceSourceReading } from "../../../../src/contexts/host-registration/domain/record/native-marketplace-source-reading.js";
import type { HostMarketplaceSources } from "../../../../src/contexts/host-registration/ports/host-marketplace-sources.js";
import type { FakeHostActions } from "../../../shared/testing/fake-host-actions.fake.js";

/** Not an ownership oracle: host state and add-result names are explicit. */
export class FakeHostMarketplaceSources implements HostMarketplaceSources {
  private readonly entries: Map<string, NativeMarketplaceSource | null>;
  private seenAdds = 0;
  private seenGitAdds = 0;

  constructor(
    private readonly activator: FakeHostActions,
    private readonly kind: "registry" | "effective-list",
    private readonly nameForAddedPath: (path: string) => string | undefined,
    initial: ReadonlyMap<string, NativeMarketplaceSource | null>
  ) {
    this.entries = new Map(initial);
  }

  async read(projectRoot: string): Promise<NativeMarketplaceSourceReading> {
    while (this.seenAdds < this.activator.addedMarketplaces.length) {
      const path = this.activator.addedMarketplaces[this.seenAdds++];
      const name = this.nameForAddedPath(path);
      if (name === undefined)
        return {
          location: `fake native host (cwd ${projectRoot})`,
          unreadable: `no catalogue identity for added path ${path}`,
        };
      this.entries.set(
        name,
        this.kind === "registry"
          ? { kind: "registry", source: path }
          : { kind: "effective-list", root: path, sourceType: "local", source: path }
      );
    }
    while (this.seenGitAdds < this.activator.addedGitMarketplaces.length) {
      const { url, ref } = this.activator.addedGitMarketplaces[this.seenGitAdds++];
      const name = this.nameForAddedPath(url);
      if (name !== undefined) this.entries.set(name, { kind: "git", source: url, ref });
    }
    return { location: `fake native host (cwd ${projectRoot})`, entries: new Map(this.entries) };
  }
}
