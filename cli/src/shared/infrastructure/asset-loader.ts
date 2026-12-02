import type { ConfigAsset } from "../domain/reading/config-asset.js";
import { AssetNotFoundError } from "../domain/shared.error.js";
import type { AssetProvider } from "../ports/asset-provider.js";

interface ConfigAssetCatalog {
  profile(id: string): {
    configAsset(name: string): { readonly content: ConfigAsset } | undefined;
  };
}

export class BundledAssetProviderAdapter implements AssetProvider {
  constructor(private readonly tools: ConfigAssetCatalog) {}

  loadConfigAsset(toolId: string, fileName: string): ConfigAsset {
    const shipped = this.tools.profile(toolId).configAsset(fileName);
    if (shipped === undefined) {
      throw new AssetNotFoundError(`${toolId}/${fileName}`);
    }
    return shipped.content;
  }
}
