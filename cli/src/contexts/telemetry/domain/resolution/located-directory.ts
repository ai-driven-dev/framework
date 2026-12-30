import type { CloneIdentity } from "../consent/clone-identity.js";

/** What a working directory is, as it stands now. */
export type LocatedDirectory =
  | { readonly status: "gone" }
  | { readonly status: "outside-repository" }
  /** A `.git` git cannot read may still be a clone, so it is not called outside any. */
  | { readonly status: "unreadable" }
  | {
      readonly status: "repository";
      /** The working tree the directory is in: a linked worktree is its own root. */
      readonly root: string;
      /** The main working tree, which a linked worktree shares its repository with. */
      readonly mainRoot: string;
      /** `null` when the platform gives that directory no identity. */
      readonly clone: CloneIdentity | null;
      /** `origin`'s url as git prints it; the caller reduces it and never keeps it. */
      readonly remote: string | null;
      /** The lowest root commit sha. */
      readonly rootCommit: string | null;
    };
