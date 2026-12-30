import { ManifestUnavailableError } from "../../contract/installation.error.js";
import type { Manifest } from "../../domain/manifest.js";
import type { ManifestRepository } from "../../ports/manifest-repository.js";

export async function requireManifest(
  manifestRepo: Pick<ManifestRepository, "load">
): Promise<Manifest> {
  const manifest = await manifestRepo.load();
  if (manifest === null) throw new ManifestUnavailableError("manifest-missing");
  return manifest;
}
