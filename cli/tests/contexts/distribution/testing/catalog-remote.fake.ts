import { createHash } from "node:crypto";
import { join } from "node:path";
import { CatalogRefRaceError } from "../../../../src/contexts/distribution/contract/distribution.error.js";
import type {
  CatalogRefs,
  ReleaseTagState,
} from "../../../../src/contexts/distribution/domain/publish/catalog-refs.js";
import type {
  CatalogRemote,
  PushMode,
  StagedTree,
} from "../../../../src/contexts/distribution/ports/catalog-remote.js";
import type { FileReader } from "../../../../src/shared/ports/file-reader.js";

interface Commit {
  readonly tree: string;
  readonly parent?: string;
}

const digest = (...parts: readonly (string | undefined)[]): string =>
  createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 40);

/** A Git remote held in memory: refs, commits and trees named by what they hold. It answers what
 * the port promises and decides nothing a release rule decides. */
export class InMemoryCatalogRemote implements CatalogRemote {
  /** How many times the remote was closed. */
  closes = 0;
  /** Runs just before a push lands: another run getting there first. */
  beforePush: (() => void) | undefined;
  /** What was asked of the remote, in order, by method name. */
  readonly calls: string[] = [];
  private readonly commits = new Map<string, Commit>();
  private readonly refsByRemote = new Map<string, Map<string, string>>();

  constructor(private readonly fs: FileReader) {}

  async readRefs(request: { remote: string; branch: string; tag: string }): Promise<CatalogRefs> {
    this.calls.push("readRefs");
    const refs = this.refsOf(request.remote);
    const tip = refs.get(`refs/heads/${request.branch}`);
    const tagged = refs.get(`refs/tags/${request.tag}`);
    const tagPrefix = `refs/tags/${request.branch}-v`;
    const onTip = [...refs]
      .filter(([name, commit]) => name.startsWith(tagPrefix) && commit === tip)
      .map(([name]) => name.slice("refs/tags/".length));
    return {
      ...(tip !== undefined && { stable: { commit: tip, tags: onTip } }),
      ...(tagged !== undefined && { release: this.releaseOf(tagged) }),
    };
  }

  async stageTree(request: {
    remote: string;
    dir: string;
    parent?: string;
    message: string;
  }): Promise<StagedTree> {
    this.calls.push("stageTree");
    const files = (await this.fs.listDirectory(request.dir)).sort();
    const entries = await Promise.all(
      files.map(async (file) => [file, await this.fs.readFile(join(request.dir, file))] as const)
    );
    const tree = digest(...entries.flat());
    const commit = digest(tree, request.parent, request.message);
    this.commits.set(commit, {
      tree,
      ...(request.parent !== undefined && { parent: request.parent }),
    });
    return { commit, tree };
  }

  async pushRef(request: {
    remote: string;
    commit: string;
    ref: string;
    mode: PushMode;
  }): Promise<void> {
    this.calls.push("pushRef");
    this.beforePush?.();
    const refs = this.refsOf(request.remote);
    if (this.refuses(request.mode, refs.get(request.ref), request.commit)) {
      throw new CatalogRefRaceError(request.ref);
    }

    refs.set(request.ref, request.commit);
  }

  async close(): Promise<void> {
    this.closes += 1;
  }

  /** The commit a ref points at, or undefined. */
  refCommit(remote: string, ref: string): string | undefined {
    return this.refsOf(remote).get(ref);
  }

  /** Makes `branch` serve `commit`, as an earlier release run left it. */
  serve(remote: string, branch: string, commit: string | undefined): void {
    if (commit !== undefined) this.refsOf(remote).set(`refs/heads/${branch}`, commit);
  }

  /** Makes a version tag name `commit`, as another run left it. */
  tagAt(remote: string, tag: string, commit: string | undefined): void {
    if (commit !== undefined) this.refsOf(remote).set(`refs/tags/${tag}`, commit);
  }

  /** The parent of a commit, or undefined for a root commit. */
  parentOf(commit: string): string | undefined {
    return this.commits.get(commit)?.parent;
  }

  private refuses(mode: PushMode, current: string | undefined, commit: string): boolean {
    if (current === undefined) return false;
    if (mode === "create") return true;
    if (mode === "fast-forward") return !this.descends(commit, current);
    throw new Error(`unknown push mode ${String(mode)}`);
  }

  private refsOf(remote: string): Map<string, string> {
    const known = this.refsByRemote.get(remote);
    if (known !== undefined) return known;
    const created = new Map<string, string>();
    this.refsByRemote.set(remote, created);
    return created;
  }

  private releaseOf(commit: string): ReleaseTagState {
    const found = this.commits.get(commit);
    if (found === undefined) throw new Error(`unknown commit ${commit}`);
    return {
      commit,
      tree: found.tree,
      ...(found.parent !== undefined && { parent: found.parent }),
    };
  }

  /** Whether `commit` is `ancestor` or has it in its history. */
  private descends(commit: string, ancestor: string): boolean {
    for (let at: string | undefined = commit; at !== undefined; at = this.commits.get(at)?.parent) {
      if (at === ancestor) return true;
    }
    return false;
  }
}
