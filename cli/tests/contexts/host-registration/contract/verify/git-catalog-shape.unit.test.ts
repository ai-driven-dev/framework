import { describe, expect, it } from "vitest";
import { gitCatalogShapeOf } from "../../../../../src/contexts/host-registration/contract/verify/git-catalog-shape.js";

const GIT = {
  ref: { form: "url-fragment" },
  catalogFormat: "plugin-root",
  stateVariables: [],
} as const;

describe("the shape of a host that adds a Git catalog with no login", () => {
  it("is the host's own shape once it declares how", () => {
    const shape = { enableVerb: "install", unattendedGitCatalog: GIT };

    expect(gitCatalogShapeOf(shape)).toStrictEqual(shape);
  });

  it("is nothing for a host that declares none", () => {
    const shape: { enableVerb: string; unattendedGitCatalog?: typeof GIT } = {
      enableVerb: "install",
    };

    expect(gitCatalogShapeOf(shape)).toBeUndefined();
  });
});
