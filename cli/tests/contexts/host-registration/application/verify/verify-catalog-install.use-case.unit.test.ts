import { describe, expect, it } from "vitest";
import type { VerifyCatalogInstallRequest } from "../../../../../src/contexts/host-registration/application/verify/catalog-install-proof.js";
import { VerifyCatalogInstall } from "../../../../../src/contexts/host-registration/application/verify/verify-catalog-install.use-case.js";
import {
  CatalogInstallMismatchError,
  HostBinaryMissingError,
  NativePluginCliError,
} from "../../../../../src/contexts/host-registration/contract/host-registration.error.js";
import { TOOL } from "../../../../shared/testing/registered-tools.builder.js";
import { FakeCatalogInstallHost } from "../../testing/catalog-install-host.fake.js";
import { FakeIsolatedHostProfiles } from "../../testing/fake-isolated-host-profiles.fake.js";

const REQUEST: VerifyCatalogInstallRequest = {
  tool: TOOL.claude,
  url: "https://example.test/catalog.git",
  ref: "v1.0.0",
  marketplace: "cat",
  plugins: [
    { name: "a", version: "1.0.0" },
    { name: "b", version: "2.0.0" },
  ],
};

const LISTED = new Map([
  ["a@cat", "1.0.0"],
  ["b@cat", "2.0.0"],
]);

function given(host = new FakeCatalogInstallHost({ listed: LISTED })) {
  const profiles = new FakeIsolatedHostProfiles(host);
  return { host, profiles, verify: new VerifyCatalogInstall(profiles) };
}

describe("proving an install from a Git catalog", () => {
  it("adds the catalog at its ref and installs each plugin at user scope, then reports what the host holds", async () => {
    const { host, verify } = given();

    await expect(verify.execute(REQUEST)).resolves.toStrictEqual({
      installed: [
        { ref: "a@cat", version: "1.0.0" },
        { ref: "b@cat", version: "2.0.0" },
      ],
    });
    expect(host.added).toStrictEqual([
      { source: { url: REQUEST.url, ref: REQUEST.ref }, scope: "user" },
    ]);
    expect(host.enabled).toStrictEqual([
      { ref: "a@cat", scope: "user" },
      { ref: "b@cat", scope: "user" },
    ]);
  });

  it("opens the profile for the tool, with the redirect it is asked for and none otherwise", async () => {
    const redirect = { from: "https://example.test/catalog.git", to: "/srv/catalog.git" };
    const { profiles, verify } = given();

    await verify.execute(REQUEST);
    await verify.execute({ ...REQUEST, redirect });

    expect(profiles.opened).toStrictEqual([
      { tool: TOOL.claude, options: { redirect: undefined } },
      { tool: TOOL.claude, options: { redirect } },
    ]);
  });

  it("names the plugin listed at another version, and the one not listed", async () => {
    const { verify } = given(new FakeCatalogInstallHost({ listed: new Map([["a@cat", "0.9.0"]]) }));

    await expect(verify.execute(REQUEST)).rejects.toStrictEqual(
      new CatalogInstallMismatchError(
        ["b@cat"],
        [{ ref: "a@cat", expected: "1.0.0", listed: "0.9.0" }]
      )
    );
  });

  it("refuses, rather than read it as nothing installed, a list that cannot be read", async () => {
    const { verify } = given(new FakeCatalogInstallHost({ unreadable: true }));

    await expect(verify.execute(REQUEST)).rejects.toStrictEqual(
      new NativePluginCliError("claude: its plugin list cannot be read.")
    );
  });

  it.each(["add", "enable"] as const)(
    "names the host's refusal to %s, and reads no list after it",
    async (step) => {
      const { host, verify } = given(
        new FakeCatalogInstallHost({
          listed: LISTED,
          refusal: { detail: "claude refused" },
          refusesOnly: step,
        })
      );

      await expect(verify.execute(REQUEST)).rejects.toStrictEqual(
        new NativePluginCliError("claude refused")
      );
      expect(host.listReads).toBe(0);
    }
  );

  it("proves nothing, adding nothing, when the host's CLI is not on the PATH", async () => {
    const { host, verify } = given(new FakeCatalogInstallHost({ available: false }));

    await expect(verify.execute(REQUEST)).rejects.toStrictEqual(
      new HostBinaryMissingError(TOOL.claude)
    );
    expect(host.added).toStrictEqual([]);
  });

  it.each([
    ["it verifies", new FakeCatalogInstallHost({ listed: LISTED })],
    ["the host refuses", new FakeCatalogInstallHost({ refusal: { detail: "no" } })],
    [
      "the host lists the wrong version",
      new FakeCatalogInstallHost({
        listed: new Map([
          ["a@cat", "0.0.1"],
          ["b@cat", "0.0.2"],
        ]),
      }),
    ],
    ["the host's CLI is missing", new FakeCatalogInstallHost({ available: false })],
  ])("removes the profile when %s", async (_case, host) => {
    const { profiles, verify } = given(host);

    await verify.execute(REQUEST).catch(() => undefined);

    expect(profiles.removed).toBe(true);
  });
});
