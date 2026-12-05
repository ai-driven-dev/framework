import { mkdir } from "node:fs/promises";
import { UnregisteredToolError } from "../../../shared/domain/shared.error.js";
import type { AiToolId } from "../../../shared/domain/tool.js";
import type { MakeTemporaryDirectory } from "../../../shared/ports/file-writer.js";
import type { WithGitCatalog } from "../contract/verify/git-catalog-shape.js";
import { isolatedEnvironment } from "../domain/verify/isolated-environment.js";
import type { HostCliShape } from "../ports/host-cli-shape.js";
import type { CatalogInstallHost } from "../ports/verify/catalog-install-host.js";
import type {
  IsolatedHostProfile,
  IsolatedHostProfiles,
} from "../ports/verify/isolated-host-profiles.js";
import type { HostProcess } from "./host-process.js";

/** What it takes to run a tool's host: its binary, and how it is driven, which includes how it
 * takes a Git catalog. */
export interface IsolatedHostSpec {
  readonly binary: string;
  readonly shape: WithGitCatalog<HostCliShape>;
}

/** Runs a tool's host in a directory of its own, so nothing it reads or writes is the machine's. */
export class IsolatedHostProfileAdapter implements IsolatedHostProfiles {
  constructor(
    private readonly hosts: ReadonlyMap<AiToolId, IsolatedHostSpec>,
    private readonly hostOver: (
      spec: IsolatedHostSpec,
      env: NonNullable<HostProcess["env"]>
    ) => CatalogInstallHost,
    private readonly makeTemporaryDirectory: MakeTemporaryDirectory
  ) {}

  async open(
    tool: AiToolId,
    options: Parameters<IsolatedHostProfiles["open"]>[1]
  ): Promise<IsolatedHostProfile> {
    const spec = this.hosts.get(tool);
    if (spec === undefined) throw new UnregisteredToolError(tool);
    const { path: profile, dispose } = await this.makeTemporaryDirectory("aidd-host-profile-");
    try {
      const { variables, directories } = isolatedEnvironment({
        ambient: process.env,
        platform: process.platform,
        profile,
        stateVariables: spec.shape.unattendedGitCatalog.stateVariables,
        redirect: options.redirect,
      });
      await Promise.all(directories.map((directory) => mkdir(directory, { recursive: true })));
      return { host: this.hostOver(spec, variables), dispose };
    } catch (error) {
      await dispose();
      throw error;
    }
  }
}
