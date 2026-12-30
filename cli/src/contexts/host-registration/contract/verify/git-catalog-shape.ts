import type { UnattendedGitCatalog } from "../native-registration-spec.js";

/** What a host's shape holds once it declares how it adds a Git catalog with no login. */
export type WithGitCatalog<Shape extends { unattendedGitCatalog?: UnattendedGitCatalog }> = Shape &
  Required<Pick<Shape, "unattendedGitCatalog">>;

/** The shape of a host that adds a Git catalog with no login, none for a host that does not: the
 * one place that says which tools host a catalog. */
export function gitCatalogShapeOf<Shape extends { unattendedGitCatalog?: UnattendedGitCatalog }>(
  shape: Shape
): WithGitCatalog<Shape> | undefined {
  const { unattendedGitCatalog } = shape;
  return unattendedGitCatalog === undefined ? undefined : { ...shape, unattendedGitCatalog };
}
