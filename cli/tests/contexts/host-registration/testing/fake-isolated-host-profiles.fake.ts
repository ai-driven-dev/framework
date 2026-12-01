import type {
  IsolatedHostProfile,
  IsolatedHostProfiles,
} from "../../../../src/contexts/host-registration/ports/verify/isolated-host-profiles.js";
import type { AiToolId } from "../../../../src/shared/domain/tool.js";
import type { FakeCatalogInstallHost } from "./catalog-install-host.fake.js";

type OpenOptions = Parameters<IsolatedHostProfiles["open"]>[1];

/** Hands out the one host it was given, as a profile that remembers whether it was removed. */
export class FakeIsolatedHostProfiles implements IsolatedHostProfiles {
  readonly opened: { tool: AiToolId; options: OpenOptions }[] = [];
  removed = false;

  constructor(private readonly host: FakeCatalogInstallHost) {}

  async open(tool: AiToolId, options?: OpenOptions): Promise<IsolatedHostProfile> {
    this.opened.push({ tool, options });
    return {
      host: this.host,
      dispose: async () => {
        this.removed = true;
      },
    };
  }
}
