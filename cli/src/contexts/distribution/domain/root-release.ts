/** Root release tag: `v` followed by a digit (`v4.0.0`, `v3.7.3-pm.1`). Release-please's
 * per-component tags are not install units: the marketplace manifest lives at the repository root. */
const ROOT_RELEASE_TAG_REGEX = /^v\d/;

/** The root release tags among `tags`, in the order given (the forge lists newest first). */
export function rootReleaseTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => ROOT_RELEASE_TAG_REGEX.test(tag));
}

/** A release-please component tag: the `cli` or a plugin (`aidd-*`) name, `-v` and a version, whole.
 * Any other ref, a branch such as `release-v5.15.0` included, is a ref a person may mean. */
const COMPONENT_RELEASE_TAG_REGEX = /^(?:cli|aidd-[a-z0-9-]+)-v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/** Whether `ref` is a component tag: the repository has them, but none is a framework release. */
export function isComponentReleaseTag(ref: string): boolean {
  return COMPONENT_RELEASE_TAG_REGEX.test(ref);
}
