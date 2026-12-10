import { AdvanceStableCatalog } from "../../../../src/contexts/distribution/application/publish/advance-stable-catalog.use-case.js";
import { TagCatalogRelease } from "../../../../src/contexts/distribution/application/publish/tag-catalog-release.use-case.js";
import type { CatalogRemote } from "../../../../src/contexts/distribution/ports/publish/catalog-remote.js";
import type { GitRedirect } from "../../../../src/shared/domain/git/git-redirect.js";
import type { FileReader } from "../../../../src/shared/ports/file-reader.js";
import type { FileWriter } from "../../../../src/shared/ports/file-writer.js";
import { CATALOG_FILE, PLUGIN_MANIFEST_FILE } from "./built-catalog.builder.js";

/** The two use cases of a release over one remote, driven for one tool, and one variant of it when given, over one built catalog. */
export function aPublicationRun(
  fs: FileReader & FileWriter,
  remote: CatalogRemote,
  location: string,
  dir: string,
  redirect?: GitRedirect,
  variant?: "models"
) {
  const tag = (version: string) =>
    new TagCatalogRelease(fs, remote).execute({
      remote: location,
      redirect,
      tool: "claude",
      variant,
      version,
      catalogDir: dir,
      catalogFile: CATALOG_FILE,
      catalogFormat: "typed-source",
      pluginManifestFile: PLUGIN_MANIFEST_FILE,
    });
  return {
    tag,
    advance: (version: string) =>
      new AdvanceStableCatalog(remote).execute({
        remote: location,
        redirect,
        tool: "claude",
        variant,
        version,
      }),
    /** Tags a release whose catalog carries a file of its own, so each version names a commit of its own. */
    tagged: async (version: string) => {
      await fs.writeFile(`${dir}/RELEASE.txt`, version);
      return tag(version);
    },
  };
}

export const failureOf = (run: () => Promise<unknown>): Promise<unknown> =>
  run().then(
    () => undefined,
    (error: unknown) => error
  );
