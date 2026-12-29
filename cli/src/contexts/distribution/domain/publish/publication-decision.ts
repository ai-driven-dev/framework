import { type CatalogRefs, isNewerRelease, stableVersionOf } from "./catalog-refs.js";

export type TagDecision =
  | { readonly kind: "already-tagged" }
  | { readonly kind: "conflict" }
  | { readonly kind: "untagged-tip" }
  | { readonly kind: "tag"; readonly parent?: string };

export type AdvanceDecision =
  | { readonly kind: "advance"; readonly commit: string }
  | { readonly kind: "current" }
  | { readonly kind: "stale" }
  | { readonly kind: "untagged-tip" }
  | { readonly kind: "tag-missing" }
  | { readonly kind: "built-on-older-history" };

export interface TagQuestion {
  readonly channel: string;
  readonly refs: CatalogRefs;
  readonly tree: string;
  readonly version: string;
}

export interface AdvanceQuestion {
  readonly channel: string;
  readonly refs: CatalogRefs;
  readonly version: string;
}

/** A replay is answered before the served tip is read: it must not fail on history it never touches. */
export function tagDecision({ channel, refs, tree, version }: TagQuestion): TagDecision {
  if (refs.release !== undefined) {
    return { kind: refs.release.tree === tree ? "already-tagged" : "conflict" };
  }
  if (refs.stable === undefined) return { kind: "tag" };
  const served = stableVersionOf(channel, refs);
  if (served === undefined) return { kind: "untagged-tip" };
  // An older release is a root commit: it must not sit above a newer one on the stable history.
  return isNewerRelease(version, served)
    ? { kind: "tag", parent: refs.stable.commit }
    : { kind: "tag" };
}

export function advanceDecision({ channel, refs, version }: AdvanceQuestion): AdvanceDecision {
  const { release, stable } = refs;
  if (release === undefined) return { kind: "tag-missing" };
  if (stable === undefined) return { kind: "advance", commit: release.commit };
  const served = stableVersionOf(channel, refs);
  if (served === undefined) return { kind: "untagged-tip" };
  if (version === served) return { kind: "current" };
  if (!isNewerRelease(version, served)) return { kind: "stale" };
  // The branch moves by fast-forward only: a release not built on the tip it is served after can
  // never land, and a retry would meet the same refusal.
  return release.parent === stable.commit
    ? { kind: "advance", commit: release.commit }
    : { kind: "built-on-older-history" };
}
