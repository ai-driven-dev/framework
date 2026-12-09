import { describe, expect, it } from "vitest";
import type { HostRecording, RecordedStep } from "../../../../scripts/host-recording.mjs";
import { parsePluginList } from "../../../../src/contexts/host-registration/infrastructure/plugin-list-parsers.js";
import { registeredAiConfig } from "../../../shared/testing/catalog-of.builder.js";
import { TOOL } from "../../../shared/testing/registered-tools.builder.js";

export type RecordedHost = "claude" | "codex" | "copilot";

/** What a host's CLI did in a recording, per host, or `undefined` where it cannot be had. */
export type RecordingSource = (host: RecordedHost) => HostRecording | undefined;

function stepOf(recording: HostRecording | undefined, id: string): RecordedStep {
  const step = recording?.steps.find((candidate) => candidate.id === id);
  if (step === undefined) throw new Error(`no recorded step '${id}'`);
  return step;
}

const outputOf = (step: RecordedStep): string => `${step.stdout}${step.stderr}`;

/** Measured on real binaries; run over recordings and a live host, so a host change breaks both. */
export function describeHostBehaviorContract(
  subjectName: string,
  recordingOf: RecordingSource,
  skipHost: (host: RecordedHost) => boolean = () => false,
  timeoutMs?: number
): void {
  describe(`when the host behaviour is ${subjectName}`, () => {
    it.skipIf(skipHost("claude"))(
      "claude: adding another source under a registered name overwrites installLocation without error",
      () => {
        const recording = recordingOf("claude");
        const first = stepOf(recording, "add-first-source");
        const second = stepOf(recording, "add-second-source");

        expect([first.status, second.status]).toEqual([0, 0]);
        const installLocationAfter = (step: RecordedStep): string =>
          JSON.parse(step.files[".claude/plugins/known_marketplaces.json"] ?? "{}")["mk-one"]
            .installLocation;
        expect(installLocationAfter(first)).toBe("<markets>/a");
        expect(installLocationAfter(second)).toBe("<markets>/b");
      },
      timeoutMs
    );

    it.skipIf(skipHost("claude"))(
      "claude: refuses an uninstall whose scope differs from the install's",
      () => {
        const recording = recordingOf("claude");
        const refused = stepOf(recording, "uninstall-user-scope");

        expect(refused.status).toBe(1);
        expect(outputOf(refused)).toContain("is installed in local scope, not user");
        const installed = JSON.parse(stepOf(recording, "plugin-list-after-refusal").stdout);
        // Claude also lists its own built-in plugins, from a marketplace named `builtin`.
        expect(
          installed
            .filter((plugin: { id: string }) => plugin.id.endsWith("@mk-one"))
            .map((plugin: { id: string; scope: string }) => [plugin.id, plugin.scope])
        ).toEqual([["p@mk-one", "local"]]);
        expect(stepOf(recording, "uninstall-local-scope").status).toBe(0);
      },
      timeoutMs
    );

    it.skipIf(skipHost("codex"))(
      "codex: remove leaves an empty shell of the marketplace in the cache",
      () => {
        const recording = recordingOf("codex");

        expect(stepOf(recording, "install").tree).toContain("cx-one/p/1.0.0");
        const removed = stepOf(recording, "remove");
        expect(removed.status).toBe(0);
        expect(removed.tree).toEqual(["cx-one"]);
      },
      timeoutMs
    );

    it.skipIf(skipHost("codex"))(
      "codex: upgrade refuses a local marketplace",
      () => {
        const refused = stepOf(recordingOf("codex"), "upgrade-local-marketplace");

        expect(refused.status).toBe(1);
        expect(outputOf(refused)).toContain("is not configured as a Git marketplace");
      },
      timeoutMs
    );

    it.each(["claude", "codex", "copilot"] as const)(
      "%s: a catalog added from Git at a ref installs that release, not the branch's tip",
      (host) => {
        if (skipHost(host)) return;
        const recording = recordingOf(host);

        expect(
          ["add-git-at-ref", "install-from-git", "plugin-list-from-git"].map(
            (id) => stepOf(recording, id).status
          )
        ).toEqual([0, 0, 0]);
        const layout = registeredAiConfig(TOOL[host])
          .nativeActivation()
          ?.cliShape().pluginListLayout;
        const listed =
          parsePluginList(
            layout ?? "id-scope-rows",
            stepOf(recording, "plugin-list-from-git").stdout
          ) ?? [];
        expect(listed.find((plugin) => plugin.ref.startsWith("p@"))?.version).toBe("1.0.0");
      },
      timeoutMs
    );

    it.skipIf(skipHost("claude"))(
      "claude: its registry keeps the ref a Git catalog was added at, and the new one after a switch",
      () => {
        const recording = recordingOf("claude");
        const sourceAfter = (id: string): unknown =>
          JSON.parse(
            stepOf(recording, id).files[".claude/plugins/known_marketplaces.json"] ?? "{}"
          )["mk-one"]?.source;

        expect(sourceAfter("add-git-at-ref")).toEqual({
          source: "git",
          url: "http://127.0.0.1:<port>/catalog.git",
          ref: "v1.0.0",
        });
        expect(sourceAfter("add-git-at-other-ref")).toMatchObject({ ref: "v2.0.0" });
      },
      timeoutMs
    );

    it.skipIf(skipHost("codex"))(
      "codex: its config keeps the ref a Git catalog was added at, and the new one after a switch",
      () => {
        const recording = recordingOf("codex");
        const refAfter = (id: string): string | undefined =>
          /\[marketplaces\.cx-one\][^[]*ref = "([^"]+)"/.exec(
            stepOf(recording, id).files[".codex/config.toml"] ?? ""
          )?.[1];

        expect(refAfter("add-git-at-ref")).toBe("v1.0.0");
        expect(refAfter("add-git-at-other-ref")).toBe("v2.0.0");
      },
      timeoutMs
    );

    it.skipIf(skipHost("claude"))(
      "claude: removing a Git catalog uninstalls its plugins and says their options and data go",
      () => {
        const recording = recordingOf("claude");

        expect(stepOf(recording, "remove-git-marketplace").stdout).toContain(
          "deletes their saved options, secrets and data"
        );
        expect(
          JSON.parse(stepOf(recording, "plugin-list-after-git-remove").stdout).filter(
            (plugin: { id: string }) => plugin.id.endsWith("@mk-one")
          )
        ).toEqual([]);
      },
      timeoutMs
    );

    it.skipIf(skipHost("codex"))(
      "codex: removing a Git catalog keeps its plugin cached, and a reinstall at the other ref replaces it",
      () => {
        const recording = recordingOf("codex");

        expect(stepOf(recording, "remove-git-marketplace").tree).toContain("cx-one/p/1.0.0");
        const reinstalled = stepOf(recording, "reinstall-after-ref-switch").tree ?? [];
        expect(reinstalled).toContain("cx-one/p/2.0.0");
        expect(reinstalled).not.toContain("cx-one/p/1.0.0");
      },
      timeoutMs
    );

    it.skipIf(skipHost("claude"))(
      "claude: a Git catalog added at project scope is declared in the local settings at its ref",
      () => {
        const settings = JSON.parse(
          stepOf(recordingOf("claude"), "add-git-at-project-scope").files[
            "<proj>/.claude/settings.local.json"
          ] ?? "{}"
        );

        expect(settings.extraKnownMarketplaces?.["mk-one"]?.source).toEqual({
          source: "git",
          url: "http://127.0.0.1:<port>/catalog.git",
          ref: "v1.0.0",
        });
      },
      timeoutMs
    );

    it.skipIf(skipHost("copilot"))(
      "copilot: a marketplace update exits 1 on a local path that is gone, and 0 while it resolves",
      () => {
        const recording = recordingOf("copilot");

        expect(stepOf(recording, "update-marketplace-present").status).toBe(0);
        const vanished = stepOf(recording, "update-marketplace-vanished");
        expect(vanished.status).toBe(1);
        expect(outputOf(vanished)).toContain("Local marketplace path does not exist");
      },
      timeoutMs
    );
  });
}

/** Two recordings must agree on every step's exit status: a version bump must not hide drift. */
export function statusesOf(recording: HostRecording): [string, number | null][] {
  return recording.steps.map((step) => [step.id, step.status]);
}
