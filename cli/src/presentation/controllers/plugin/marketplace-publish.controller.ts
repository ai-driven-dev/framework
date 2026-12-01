import type { Command } from "commander";
import type { PublishMarketplaces } from "../../../orchestration/marketplace/publish/publish-marketplaces.use-case.js";
import { printPublication } from "../../presenters/plugin/marketplace-publish.presenter.js";
import { type ContainerFactory, parseGlobalOptions } from "../menu/global-options.controller.js";

/** What this command reads of the container. */
export interface MarketplacePublishContainer {
  publish: {
    publishMarketplaces(options: {
      redirect?: { from: string; to: string };
    }): Pick<PublishMarketplaces, "execute">;
  };
}

interface PublishOptions {
  readonly release: string;
  readonly remote: string;
  readonly source?: string;
  readonly redirect?: string;
}

export function registerPublish(
  program: Command,
  marketplace: Command,
  containerOf: ContainerFactory<MarketplacePublishContainer>
): void {
  marketplace
    .command("publish")
    .description("Publish each tool's marketplace for a release to a Git remote")
    .requiredOption("--release <vX.Y.Z>", "Release version to publish")
    .requiredOption("--remote <url>", "Git remote that serves the catalogs")
    .option("--source <dir>", "Framework sources to build from (default: the project)")
    .option("--redirect <path>", "Read and write this path wherever git is asked for the remote")
    .action(async (options: PublishOptions) => {
      const { verbose, output, projectRoot } = parseGlobalOptions(program);
      const container = await containerOf(projectRoot, { verbose }, output);
      const redirect =
        options.redirect === undefined ? undefined : { from: options.remote, to: options.redirect };
      const result = await container.publish.publishMarketplaces({ redirect }).execute({
        release: options.release,
        remote: options.remote,
        sourceDir: options.source ?? projectRoot,
        redirect,
      });
      printPublication(output, options.release, result);
    });
}
