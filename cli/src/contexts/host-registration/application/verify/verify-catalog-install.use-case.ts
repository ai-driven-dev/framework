import {
  CatalogInstallMismatchError,
  HostBinaryMissingError,
  NativePluginCliError,
} from "../../contract/host-registration.error.js";
import type {
  CatalogInstallProof,
  VerifyCatalogInstallRequest,
} from "../../contract/verify/catalog-install.js";
import { refOnHostName } from "../../domain/record/host-ref.js";
import { proveInstall } from "../../domain/verify/install-proof.js";
import type { IsolatedHostProfiles } from "../../ports/verify/isolated-host-profiles.js";
import { throwRefusal } from "../throw-refusal.js";

/** Proves a host installs a Git catalog's plugins at the versions the catalog declares, in a
 * profile of its own that is gone when the proof is. A host that lists no version of a plugin it
 * installed is a mismatch; one whose list cannot be read proves nothing and is refused. */
export class VerifyCatalogInstall {
  constructor(private readonly profiles: IsolatedHostProfiles) {}

  async execute(request: VerifyCatalogInstallRequest): Promise<CatalogInstallProof> {
    const profile = await this.profiles.open(request.tool, { redirect: request.redirect });
    try {
      const { host } = profile;
      if (!host.isAvailable()) throw new HostBinaryMissingError(request.tool);
      throwRefusal(host.addGitMarketplace({ url: request.url, ref: request.ref }, "user"));
      for (const plugin of request.plugins)
        throwRefusal(host.enablePlugin(refOnHostName(plugin.name, request.marketplace), "user"));
      const listed = host.installedVersionsFrom(request.marketplace);
      if (listed === undefined)
        throw new NativePluginCliError(`${request.tool}: its plugin list cannot be read.`);
      const proof = proveInstall(request.marketplace, request.plugins, listed);
      if (proof.kind === "unproven")
        throw new CatalogInstallMismatchError(proof.missing, proof.mismatched);
      return { installed: proof.installed };
    } finally {
      await profile.dispose();
    }
  }
}
