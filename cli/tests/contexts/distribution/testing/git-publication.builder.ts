import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CatalogRemote } from "../../../../src/contexts/distribution/ports/publish/catalog-remote.js";
import { FileAdapter } from "../../../../src/shared/infrastructure/file-adapter.js";
import { sandboxGitRunner } from "../../../shared/testing/git-sandbox.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";
import { aBuiltCatalog, type BuiltCatalogOptions } from "./built-catalog.builder.js";
import { aGitCatalogRemote } from "./git-catalog-remote.builder.js";
import { aBareRemote } from "./git-remote.builder.js";
import { aPublicationRun } from "./publication-run.builder.js";

/** A remote that lets something else happen just before a push of its sessions lands: another run getting there first. */
function interrupted(remote: CatalogRemote, before: () => Promise<void>): CatalogRemote {
  return {
    holdsTag: (location, tag) => remote.holdsTag(location, tag),
    session: (location, work) =>
      remote.session(location, (session) =>
        work({
          readRefs: (request) => session.readRefs(request),
          stageTree: (request) => session.stageTree(request),
          pushRef: async (request) => {
            await before();
            return session.pushRef(request);
          },
        })
      ),
  };
}

/** Releases of a built catalog on disk, published by real git to a bare repository. */
export async function aGitPublication(catalog: BuiltCatalogOptions = {}, variant?: "models") {
  const bare = await aBareRemote();
  const fs = new FileAdapter();
  const root = await mkdtemp(join(tmpdir(), "aidd-publish-tree-"));
  const dir = join(root, "claude");
  await aBuiltCatalog(fs, dir, catalog);
  const git = () => aGitCatalogRemote(sandboxGitRunner(bare.env));
  const run = aPublicationRun(fs, git(), bare.path, dir);
  const variantRun = aPublicationRun(fs, git(), bare.path, dir, undefined, variant);
  return {
    bare,
    fs,
    dir,
    ...run,
    /** The same catalog published as the variant given, on the remote of the default one. */
    variant: variantRun,
    /** The refs of the remote with the commit each names, to compare before and after a run. */
    refs: () => Object.fromEntries(bare.refNames().map((ref) => [ref, bare.refCommit(ref)])),
    /** Another process publishing to the same remote with the same catalog directory. */
    other: aPublicationRun(fs, git(), bare.path, dir),
    /** The run of a process that something else interrupts before each of its pushes. */
    interruptedBy: (before: () => Promise<void>) =>
      aPublicationRun(fs, interrupted(git(), before), bare.path, dir),
    dispose: async () => {
      await bare.dispose();
      await removeTree(root);
    },
  };
}
