import type {
  UninstallTools,
  UninstallToolsRequest,
  UninstallToolsResult,
} from "../../contexts/installation/application/uninstall-tools.use-case.js";

export class UninstallProjectTools {
  constructor(
    private readonly uninstallTools: Pick<UninstallTools, "execute">,
    private readonly records: UninstallToolsRequest["records"]
  ) {}

  execute(command: Omit<UninstallToolsRequest, "records">): Promise<UninstallToolsResult[]> {
    return this.uninstallTools.execute({ ...command, records: this.records });
  }
}
