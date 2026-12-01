import { afterEach, beforeEach, describe } from "vitest";
import { HostCliAdapter } from "../../../../src/contexts/host-registration/infrastructure/host-cli-adapter.js";
import { parsePluginList } from "../../../../src/contexts/host-registration/infrastructure/plugin-list-parsers.js";
import type { HostCliShape } from "../../../../src/contexts/host-registration/ports/host-cli-shape.js";
import { registeredAiConfig } from "../../../shared/testing/catalog-of.builder.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";
import {
  type CatalogInstallScenario,
  type CatalogInstallSubject,
  describeCatalogInstallHostContract,
} from "../testing/catalog-install-host.contract.js";
import { FakeCatalogInstallHost } from "../testing/catalog-install-host.fake.js";
import { STUB_HOST_BINARY, writeStubHost } from "../testing/catalog-install-stub-host.builder.js";
import { newestRecording } from "../testing/recorded-host.builder.js";
import { scratchDirectory } from "../testing/scratch-directory.builder.js";

const FAKE_INSTALLED = { ref: "p@m", version: "1.0.0" } as const;

describeCatalogInstallHostContract(
  "the fake",
  async (scenario: CatalogInstallScenario): Promise<CatalogInstallSubject> => ({
    host: new FakeCatalogInstallHost({
      available: scenario !== "absent",
      listed: new Map([[FAKE_INSTALLED.ref, FAKE_INSTALLED.version]]),
      ...(scenario === "refusing" ? { refusal: { detail: "refused" }, unreadable: true } : {}),
    }),
    marketplace: "m",
    installed: FAKE_INSTALLED,
    dispose: async () => undefined,
  })
);

/** The host's CLI is a script on a `PATH` that holds nothing else, never a real host binary. */
describe.skipIf(process.platform === "win32")("on a POSIX machine", () => {
  let previousPath: string | undefined;

  beforeEach(() => {
    previousPath = process.env.PATH;
  });

  afterEach(() => {
    process.env.PATH = previousPath;
  });

  /** A stub that lists `listing`, driven with `shape`. */
  async function stubSubject(
    scenario: CatalogInstallScenario,
    shape: HostCliShape,
    listing: string,
    catalog: Pick<CatalogInstallSubject, "marketplace" | "installed">
  ): Promise<CatalogInstallSubject> {
    const scratch = await scratchDirectory();
    if (scenario !== "absent")
      await writeStubHost(scratch.dir, { refuses: scenario === "refusing", listing });
    process.env.PATH = scratch.dir;
    return {
      host: new HostCliAdapter(STUB_HOST_BINARY, shape),
      ...catalog,
      dispose: scratch.dispose,
    };
  }

  describeCatalogInstallHostContract("the adapter over a stub binary", (scenario) =>
    stubSubject(
      scenario,
      {
        pluginListLayout: "id-scope-rows",
        enableVerb: "install",
        unattendedGitCatalog: {
          ref: { form: "url-fragment" },
          catalogFormat: "typed-source",
          stateVariables: [],
        },
      },
      JSON.stringify([{ id: "p@m", scope: "user", enabled: true, version: "1.0.0" }]),
      { marketplace: "m", installed: FAKE_INSTALLED }
    )
  );

  for (const tool of [TOOL.claude, TOOL.codex, TOOL.copilot]) {
    const shape = registeredAiConfig(tool).nativeActivation()?.cliShape();
    const plugins = (output: string) =>
      parsePluginList(shape?.pluginListLayout ?? "id-scope-rows", output) ?? [];
    const recorded = newestRecording(tool).steps.filter((step) =>
      step.id.startsWith("plugin-list")
    );
    const listing = recorded.find((step) => plugins(step.stdout).some((row) => row.enabled));
    const row = plugins(listing?.stdout ?? "[]").find((candidate) => candidate.enabled);

    describeCatalogInstallHostContract(
      `the adapter replaying the recorded ${tool} list`,
      (scenario) =>
        stubSubject(scenario, shape ?? {}, listing?.stdout ?? "", {
          marketplace: row?.ref.split("@")[1] ?? "",
          installed: { ref: row?.ref ?? "", version: row?.version ?? "" },
        })
    );
  }
});
