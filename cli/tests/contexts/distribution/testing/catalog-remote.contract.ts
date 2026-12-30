import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { CatalogRemote } from "../../../../src/contexts/distribution/ports/publish/catalog-remote.js";
import type {
  CatalogSession,
  PushMode,
  StagedTree,
} from "../../../../src/contexts/distribution/ports/publish/catalog-session.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";

export interface CatalogRemoteSubject {
  readonly remote: CatalogRemote;
  /** What a request names as `remote`. */
  readonly location: string;
  dispose(): Promise<void>;
}

const BRANCH = "claude";
const TAG = "claude-v1.0.0";
const NEXT_TAG = "claude-v1.1.0";
const CATALOG = { ".claude-plugin/marketplace.json": '{"name":"aidd-framework"}', "a/b.txt": "b" };

/** What a remote serving hosted catalogs promises, whatever holds its refs. */
export function describeCatalogRemoteContract(
  subjectName: string,
  makeSubject: () => Promise<CatalogRemoteSubject>
): void {
  describe(`when a catalog is published ${subjectName}`, () => {
    const subjects: CatalogRemoteSubject[] = [];
    const directories: string[] = [];

    afterEach(async () => {
      for (const subject of subjects.splice(0)) await subject.dispose();
      for (const dir of directories.splice(0)) await removeTree(dir);
    });

    async function given() {
      const subject = await makeSubject();
      subjects.push(subject);
      const { remote, location } = subject;
      /** One run: `work` sees a session on the remote, and what it staged lives only there. */
      const run = <Result>(work: (steps: Steps) => Promise<Result>): Promise<Result> =>
        remote.session(location, (session) => work(stepsOf(session)));
      return { run };
    }

    function stepsOf(session: CatalogSession) {
      return {
        stage: async (files: Record<string, string>, parent?: string): Promise<StagedTree> =>
          session.stageTree({
            dir: await directoryOf(files),
            ...(parent !== undefined && { parent }),
            message: "publish",
          }),
        push: (commit: string, ref: string, mode: PushMode) =>
          session.pushRef({ commit, ref, mode }),
        read: (tag = TAG) => session.readRefs({ branch: BRANCH, tag }),
      };
    }

    type Steps = ReturnType<typeof stepsOf>;

    async function directoryOf(files: Record<string, string>): Promise<string> {
      const dir = await mkdtemp(join(tmpdir(), "aidd-publish-tree-"));
      directories.push(dir);
      for (const [path, content] of Object.entries(files)) {
        await mkdir(dirname(join(dir, path)), { recursive: true });
        await writeFile(join(dir, path), content);
      }
      return dir;
    }

    it("answers that it holds a release tag pushed to it, and not one never pushed", async () => {
      const subject = await makeSubject();
      subjects.push(subject);
      const { remote, location } = subject;
      await remote.session(location, async (session) => {
        const staged = await stepsOf(session).stage(CATALOG);
        await session.pushRef({ commit: staged.commit, ref: `refs/tags/${TAG}`, mode: "create" });
      });

      expect([
        await remote.holdsTag(location, TAG),
        await remote.holdsTag(location, NEXT_TAG),
      ]).toEqual([true, false]);
    });

    it("reads nothing from a remote that holds nothing", async () => {
      const { run } = await given();

      await run(async ({ read }) => {
        expect(await read()).toEqual({});
      });
    });

    it("reads back a tag's commit and the tree it carries", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const staged = await stage(CATALOG);

        await push(staged.commit, `refs/tags/${TAG}`, "create");

        expect(await read()).toEqual({ release: { commit: staged.commit, tree: staged.tree } });
      });
    });

    it("reads the commit a tagged release was built on, and none for a root commit", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const root = await stage(CATALOG);
        const child = await stage({ ...CATALOG, "a/b.txt": "c" }, root.commit);
        await push(root.commit, `refs/tags/${TAG}`, "create");
        await push(child.commit, `refs/tags/${NEXT_TAG}`, "create");

        const [rootRelease, childRelease] = [
          (await read(TAG)).release,
          (await read(NEXT_TAG)).release,
        ];

        expect([rootRelease?.parent, childRelease?.parent]).toEqual([undefined, root.commit]);
      });
    });

    it("reads the release tags that sit on the tip of the branch", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const staged = await stage(CATALOG);
        await push(staged.commit, `refs/tags/${TAG}`, "create");

        await push(staged.commit, `refs/heads/${BRANCH}`, "fast-forward");

        expect((await read()).stable).toEqual({ commit: staged.commit, tags: [TAG] });
      });
    });

    it("reads no tag on a tip that is not the commit the tag names", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const first = await stage(CATALOG);
        const second = await stage({ ...CATALOG, "a/b.txt": "c" }, first.commit);
        await push(first.commit, `refs/tags/${TAG}`, "create");
        await push(second.commit, `refs/heads/${BRANCH}`, "fast-forward");

        expect((await read()).stable).toEqual({ commit: second.commit, tags: [] });
      });
    });

    it("reads only the tags of its own branch", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const staged = await stage(CATALOG);
        await push(staged.commit, "refs/tags/codex-v1.0.0", "create");
        await push(staged.commit, `refs/heads/${BRANCH}`, "fast-forward");

        expect((await read()).stable?.tags).toEqual([]);
      });
    });

    it("stages equal trees for equal directories and another tree for other files", async () => {
      const { run } = await given();

      await run(async ({ stage }) => {
        const [first, again, other] = [
          await stage(CATALOG),
          await stage(CATALOG),
          await stage({ ...CATALOG, "a/b.txt": "other" }),
        ];

        expect([first.tree === again.tree, first.tree === other.tree]).toEqual([true, false]);
      });
    });

    it("moves a branch to a commit built on its tip", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const first = await stage(CATALOG);
        await push(first.commit, `refs/heads/${BRANCH}`, "fast-forward");
        const second = await stage({ ...CATALOG, "a/b.txt": "c" }, first.commit);

        await push(second.commit, `refs/heads/${BRANCH}`, "fast-forward");

        expect((await read()).stable?.commit).toBe(second.commit);
      });
    });

    it("refuses to move a branch to a commit that does not build on its tip", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const first = await stage(CATALOG);
        await push(first.commit, `refs/heads/${BRANCH}`, "fast-forward");
        const unrelated = await stage({ ...CATALOG, "a/b.txt": "c" });

        await expect(
          push(unrelated.commit, `refs/heads/${BRANCH}`, "fast-forward")
        ).rejects.toThrow(
          expect.objectContaining({ code: "catalog-ref-race", ref: `refs/heads/${BRANCH}` })
        );
        expect((await read()).stable?.commit).toBe(first.commit);
      });
    });

    it("refuses to create a tag that exists, and leaves it where it was", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const first = await stage(CATALOG);
        await push(first.commit, `refs/tags/${TAG}`, "create");
        const other = await stage({ ...CATALOG, "a/b.txt": "c" });

        await expect(push(other.commit, `refs/tags/${TAG}`, "create")).rejects.toThrow(
          expect.objectContaining({ code: "catalog-ref-race", ref: `refs/tags/${TAG}` })
        );
        expect((await read()).release?.commit).toBe(first.commit);
      });
    });

    it("refuses to create a branch that exists even when the commit builds on it", async () => {
      const { run } = await given();

      await run(async ({ stage, push, read }) => {
        const first = await stage(CATALOG);
        await push(first.commit, `refs/heads/${BRANCH}`, "fast-forward");
        const second = await stage({ ...CATALOG, "a/b.txt": "c" }, first.commit);

        await expect(push(second.commit, `refs/heads/${BRANCH}`, "create")).rejects.toThrow(
          expect.objectContaining({ code: "catalog-ref-race" })
        );
        expect((await read(NEXT_TAG)).stable?.commit).toBe(first.commit);
      });
    });

    it("returns what the work returns and rethrows what it throws", async () => {
      const { remote, location } = await makeSubject().then((subject) => {
        subjects.push(subject);
        return subject;
      });

      const returned = await remote.session(location, async () => "result");
      const thrown = await remote
        .session(location, async () => {
          throw new Error("work failed");
        })
        .catch((error: unknown) => error);

      expect([returned, thrown]).toEqual(["result", new Error("work failed")]);
    });

    it("keeps a ref pushed in one session for the sessions after it", async () => {
      const { run } = await given();
      const staged = await run(async ({ stage, push }) => {
        const created = await stage(CATALOG);
        await push(created.commit, `refs/tags/${TAG}`, "create");
        return created;
      });

      const refs = await run(({ read }) => read());

      expect(refs.release).toEqual({ commit: staged.commit, tree: staged.tree });
    });
  });
}
