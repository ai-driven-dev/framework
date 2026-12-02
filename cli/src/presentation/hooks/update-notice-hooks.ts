import type { Command } from "commander";
import type { PrintUpdateNotice } from "../../contexts/update/application/print-update-notice.use-case.js";
import type { RefreshUpdateCheck } from "../../contexts/update/application/refresh-update-check.use-case.js";
import { type ContainerFactory, outputOf } from "../controllers/menu/global-options.controller.js";
import { render } from "../errors/error-translator.presenter.js";

export interface UpdateNoticeContainer {
  shared: { logger: { warn(message: string): void; debug(message: string): void } };
  update: {
    printUpdateNotice: Pick<PrintUpdateNotice, "execute">;
    refreshUpdateCheck: Pick<RefreshUpdateCheck, "execute">;
  };
}

// Commands already paying for network I/O carry the update-check refresh: `marketplace remove` is offline and `update` already resolves the latest version itself.
const ONLINE_COMMAND_PATHS = new Set([
  "marketplace refresh",
  "marketplace check",
  "marketplace list",
  "marketplace add",
  "sync",
]);

/** A hook never fails the command. */
function containerBuilt(program: Command, containerOf: ContainerFactory<UpdateNoticeContainer>) {
  const { verbose } = program.opts<{ verbose?: boolean }>();
  // biome-ignore lint/plugin: a hook never fails the command
  return containerOf(process.cwd(), { verbose: verbose ?? false }, outputOf(program)).catch(
    () => null
  );
}

export function describeUpdateNotice({
  current,
  latest,
}: {
  current: string;
  latest: string;
}): string[] {
  return [`CLI update available: v${current} → v${latest}`, "Run `aidd update`."];
}

export function registerUpdateNoticeHooks(
  program: Command,
  containerOf: ContainerFactory<UpdateNoticeContainer>
): void {
  program.hook("preAction", async (_thisCommand, actionCommand) => {
    if (process.env.AIDD_SKIP_UPDATE_CHECK === "1") return;
    // A hook runs `telemetry ingest --quiet`; an update notice would break its silence.
    if (resolveCommandPath(actionCommand).startsWith("telemetry")) return;
    const container = await containerBuilt(program, containerOf);
    if (!container) return;
    // A bare verb with no subject means "the CLI itself": `update` resolves the latest version on its own, so the generic check is redundant.
    if (actionCommand.name() === "update") return;
    await container.update.printUpdateNotice
      .execute()
      .then(({ notice }) => {
        if (notice === null) return;
        for (const line of describeUpdateNotice(notice)) container.shared.logger.warn(line);
      })
      .catch((err: unknown) => {
        container.shared.logger.debug(`CLI update check failed: ${render(err)}`);
      });
  });

  program.hook("postAction", async (_thisCommand, actionCommand) => {
    // The refresh asks GitHub for the latest release, so output captured by a test suite would change with every release; same switch shape as AIDD_SKIP_MARKETPLACE_REFRESH.
    if (process.env.AIDD_SKIP_UPDATE_CHECK === "1") return;
    if (!ONLINE_COMMAND_PATHS.has(resolveCommandPath(actionCommand))) return;
    const container = await containerBuilt(program, containerOf);
    if (!container) return;
    await container.update.refreshUpdateCheck.execute().catch((err: unknown) => {
      container.shared.logger.debug(`CLI update refresh failed: ${render(err)}`);
    });
  });
}

function resolveCommandPath(actionCommand: Command): string {
  const parts: string[] = [];
  let current: Command | null = actionCommand;
  while (current && current.name() !== "aidd") {
    parts.unshift(current.name());
    current = current.parent;
  }
  return parts.join(" ");
}
