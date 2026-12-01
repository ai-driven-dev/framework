import {
  CatalogInstallMismatchError,
  CatalogInstallRefusedError,
  HostBinaryMissingError,
} from "../../contract/host-registration.error.js";
import type { HostRefusal } from "../../domain/native-refusal.js";
import { refOnHostName } from "../../domain/record/host-ref.js";
import { proveInstall } from "../../domain/verify/install-proof.js";
import type { IsolatedHostProfiles } from "../../ports/verify/isolated-host-profiles.js";
import type { CatalogInstallProof, VerifyCatalogInstallRequest } from "./catalog-install-proof.js";

/** Proves a host installs a Git catalog's plugins at the versions the catalog declares, in a
 * profile of its own that is gone when the proof is. A host that does not list a plugin reads as
 * having installed none of it: an unreadable list is every plugin missing. */
export class VerifyCatalogInstall {
  constructor(private readonly profiles: IsolatedHostProfiles) {}

  async execute(request: VerifyCatalogInstallRequest): Promise<CatalogInstallProof> {
    const profile = await this.profiles.open(
      request.tool,
      request.redirect === undefined ? undefined : { redirect: request.redirect }
    );
    try {
      const { host } = profile;
      if (!host.isAvailable()) throw new HostBinaryMissingError(request.tool);
      refuseOn(host.addGitMarketplace({ url: request.url, ref: request.ref }, "user"));
      for (const plugin of request.plugins)
        refuseOn(host.enablePlugin(refOnHostName(plugin.name, request.marketplace), "user"));
      const listed = host.installedVersionsFrom(request.marketplace) ?? new Map<string, string>();
      const proof = proveInstall(request.marketplace, request.plugins, listed);
      if (proof.kind === "unproven")
        throw new CatalogInstallMismatchError(proof.missing, proof.mismatched);
      return { installed: proof.installed };
    } finally {
      await profile.dispose();
    }
  }
}

function refuseOn(refusal: HostRefusal): void {
  if (refusal !== undefined) throw new CatalogInstallRefusedError(refusal.detail);
}
