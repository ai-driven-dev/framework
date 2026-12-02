import type { TaskDeclaration } from "../../domain/declaration/task-declaration.js";
import type { BranchBindingStore, BranchHeads } from "../../ports/branch-binding-store.js";
import { runGit } from "./run-git.js";

const NOT_SYMBOLIC = 1;
/** `git config --unset-all` of a key that is not there: only an unset answers it. */
const KEY_ABSENT = 5;

export class GitBranchBindingStoreAdapter implements BranchBindingStore {
  /** `env` carries none of git's own variables, which would point it at another repository. */
  constructor(private readonly env: NodeJS.ProcessEnv) {}

  async heads(root: string): Promise<BranchHeads> {
    return {
      head: this.symbolicRef(root, "HEAD"),
      originHead: this.symbolicRef(root, "refs/remotes/origin/HEAD"),
    };
  }

  /** `aiddDeclaredAt` goes last, so a crash in between leaves the branch undeclared rather than half declared; `aiddDeclaredFor` names the branch so a copy or rename carries no declaration. */
  async declare(root: string, branch: string, declaration: TaskDeclaration): Promise<void> {
    const key = (variable: string): string => `branch.${branch}.${variable}`;
    this.setOrUnset(root, key("aiddTask"), declaration.task);
    this.setOrUnset(root, key("aiddTicket"), declaration.ticket);
    this.setOrUnset(root, key("aiddDeclaredFor"), branch);
    this.setOrUnset(root, key("aiddDeclaredAt"), declaration.declared_at);
  }

  private symbolicRef(root: string, ref: string): string | null {
    const run = runGit(this.env, root, ["symbolic-ref", "--quiet", ref]);
    if (run.status === 0) return run.stdout.trim();
    if (run.status === NOT_SYMBOLIC) return null;
    throw new Error(`git could not read ${ref} in ${root}`);
  }

  private setOrUnset(root: string, key: string, value: string | null): void {
    // After `--`, so a value starting with a dash is never an option. `-all`: a branch copied onto with `git branch -C` holds every key twice.
    const args =
      value === null
        ? ["config", "--local", "--unset-all", "--", key]
        : ["config", "--local", "--replace-all", "--", key, value];
    const run = runGit(this.env, root, args);
    if (run.status === 0 || run.status === KEY_ABSENT) return;
    throw new Error(`git config ${key} failed in ${root}`);
  }
}
