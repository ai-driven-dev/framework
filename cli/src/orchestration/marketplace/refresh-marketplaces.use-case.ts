import type { ListMarketplacesToRefresh } from "../../contexts/distribution/application/refresh/list-marketplaces-to-refresh.use-case.js";
import type {
  RefreshMarketplace,
  RefreshMarketplaceRequest,
} from "../../contexts/distribution/application/refresh/refresh-marketplace.use-case.js";

export interface RefreshEntryResult {
  name: string;
  status: "ok" | "failed";
  error?: unknown;
}

export interface RefreshMarketplacesResult {
  results: readonly RefreshEntryResult[];
  failedCount: number;
}

export class RefreshMarketplaces {
  constructor(
    private readonly marketplaces: Pick<ListMarketplacesToRefresh, "execute">,
    private readonly refresh: Pick<RefreshMarketplace, "execute">
  ) {}

  async execute(options: RefreshMarketplaceRequest): Promise<RefreshMarketplacesResult> {
    const results: RefreshEntryResult[] = [];
    for (const m of await this.marketplaces.execute(options)) {
      results.push(await this.refreshOne(options.projectRoot, m));
    }
    const failedCount = results.filter((r) => r.status === "failed").length;
    return { results, failedCount };
  }

  // @policy report-and-continue: a single failed marketplace must not abort the batch refresh.
  private async refreshOne(
    projectRoot: string,
    m: Parameters<RefreshMarketplace["execute"]>[1]
  ): Promise<RefreshEntryResult> {
    try {
      await this.refresh.execute(projectRoot, m);
      return { name: m.name, status: "ok" };
    } catch (err) {
      return { name: m.name, status: "failed", error: err };
    }
  }
}
