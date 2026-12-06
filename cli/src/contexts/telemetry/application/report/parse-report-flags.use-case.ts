import { InvalidReportPeriodError } from "../../contract/errors/telemetry.error.js";
import type { ReportFilters } from "../../contract/report-filter.js";
import { filtersOf } from "../../contract/report-filter.js";
import type { ReportAxis } from "../../contract/usage-report.js";
import { periodOf } from "../../domain/report/period.js";
import type { ReportUsageRequest } from "./report-usage.use-case.js";

export interface ParseReportFlagsRequest {
  readonly axis: ReportAxis;
  readonly from?: string;
  readonly to?: string;
  readonly days?: string;
  /** The filters as typed; `--repository .` is the directory `cwd`'s repository. */
  readonly filters: Partial<ReportFilters>;
  readonly cwd: string;
}

export interface ParseReportFlagsResult {
  readonly request: ReportUsageRequest;
}

/** A period that cannot be answered is refused. */
export class ParseReportFlags {
  constructor(private readonly now: () => Date) {}

  execute(command: ParseReportFlagsRequest): ParseReportFlagsResult {
    const period = periodOf(command, this.now());
    if (!period.ok) throw new InvalidReportPeriodError(period.message);
    const given = filtersOf(command.filters);
    return {
      request: {
        axis: command.axis,
        period: period.period,
        filters:
          given.repository === "." ? { ...given, repository: null, here: command.cwd } : given,
      },
    };
  }
}
