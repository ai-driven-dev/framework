import { mkdir, mkdtemp, realpath, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createOutput } from "../../../../../src/composition/shared.js";
import { ResolveReferenceRoot } from "../../../../../src/contexts/machine-claims/application/shared-source/resolve-reference-root.use-case.js";
import { FileAdapter } from "../../../../../src/shared/infrastructure/file-adapter.js";
import { removeTree } from "../../../../shared/testing/remove-tree.builder.js";

let root: string;

beforeEach(async () => {
  // macOS aliases its own tmpdir under a symlink (`/var` -> `/private/var`), so a fixture
  // built under an unresolved `root` would disagree with itself.
  root = await realpath(await mkdtemp(join(tmpdir(), "aidd-shared-source-reference-")));
});

afterEach(async () => {
  await removeTree(root);
});

describe("resolveReferenceRoot against a real symlink", () => {
  it("resolves a project reached through a symlink to its real location", async () => {
    const real = join(root, "real-project");
    const link = join(root, "link-project");
    await mkdir(real, { recursive: true });
    await symlink(real, link);
    const fs = new FileAdapter(createOutput(false));

    const resolved = await new ResolveReferenceRoot(fs).execute(link);

    expect(resolved).toBe(real);
    expect(resolved).not.toBe(link);
  });

  it("falls back to the path as given for a project that no longer exists", async () => {
    const vanished = join(root, "gone");
    const fs = new FileAdapter(createOutput(false));

    const resolved = await new ResolveReferenceRoot(fs).execute(vanished);

    expect(resolved).toBe(vanished);
  });
});
