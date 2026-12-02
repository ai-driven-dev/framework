/** Release-please component tags are not install units: the manifest lives at the repository root. */
const ROOT_RELEASE_TAG_REGEX = /^v\d/;

/** The root release tags among `tags`, in the order given (the forge lists newest first). */
export function rootReleaseTags(tags: readonly string[]): string[] {
  return tags.filter((tag) => ROOT_RELEASE_TAG_REGEX.test(tag));
}

/** Any other ref, a branch such as `release-v5.15.0` included, may be what a person means. */
const COMPONENT_RELEASE_TAG_REGEX = /^(?:cli|aidd-[a-z0-9-]+)-v\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

/** Whether `ref` is a component tag: the repository has them, but none is a framework release. */
export function isComponentReleaseTag(ref: string): boolean {
  return COMPONENT_RELEASE_TAG_REGEX.test(ref);
}
