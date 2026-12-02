import { type Command, InvalidArgumentError, Option } from "commander";
import type { RequestReportResult } from "../../../contexts/telemetry/application/report/request-report.use-case.js";
import {
  REFUSED_ENVELOPE,
  reportEnvelopeOf,
} from "../../../contexts/telemetry/contract/report-envelope.js";
import {
  ABSENT_AXES,
  type ReportFilters,
  UNATTRIBUTED_SELECTORS,
} from "../../../contexts/telemetry/contract/report-filter.js";
import { USAGE_AGENTS, USAGE_TOOLS } from "../../../contexts/telemetry/contract/usage-record.js";
import { REPORT_AXES, type ReportAxis } from "../../../contexts/telemetry/contract/usage-report.js";
import { printUsageReport } from "../../presenters/telemetry/telemetry-report.presenter.js";
import type { Output } from "../../terminal/output.model.js";
import {
  commandOf,
  type TelemetryRequests,
  type TelemetrySurface,
} from "./telemetry-surface.controller.js";

type ReportCommandOptions = {
  from?: string;
  to?: string;
  days?: string;
  axis: ReportAxis;
  json: boolean;
} & Partial<ReportFilters>;

/** Commander keeps the last of a repeated flag silently and its `choices` replaces any parser, so a repeat is refused by the flag's name here. */
function filterOptionOf(command: Command, requests: TelemetryRequests) {
  return (flags: string, kept: string, choices?: readonly string[]): Option => {
    const option = new Option(flags, `Only the ${kept}`);
    return (choices === undefined ? option : option.choices(choices)).argParser(
      (value: string, previous: string | undefined): string => {
        if (previous !== undefined) {
          command.error(`error: ${option.long} is given twice: give it once.`);
        }
        const checked = requests.checkFilterValue.execute({ value, choices });
        if (checked.status === "refused") throw new InvalidArgumentError(checked.reason);
        return checked.text;
      }
    );
  };
}

interface FilterFlag {
  readonly flags: string;
  readonly kept: string;
  readonly choices?: readonly string[];
}

const FILTER_FLAGS: readonly FilterFlag[] = [
  { flags: "--task <name>", kept: "calls of this task" },
  { flags: "--ticket <ref>", kept: "calls of this ticket, as declared" },
  { flags: "--person <id>", kept: "calls of this identity" },
  { flags: "--model <id>", kept: "calls of this model" },
  { flags: "--agent <agent>", kept: "calls of this agent", choices: USAGE_AGENTS },
  { flags: "--session <id>", kept: "calls of this session, or a start of its id" },
  {
    flags: "--repository <id>",
    kept: "calls of this repository, a start of its id, or . for the one here",
  },
  { flags: "--tool <tool>", kept: "calls of this tool", choices: USAGE_TOOLS },
  { flags: "--absent <axis>", kept: "calls with no value on this axis", choices: ABSENT_AXES },
];

function declareReportOptions(report: Command, requests: TelemetryRequests): Command {
  const filter = filterOptionOf(report, requests);
  report
    .description("Show what the work consumed, split along one axis, after reading new transcripts")
    .option("--from <date>", "First day to include, as YYYY-MM-DD (UTC)")
    .option("--to <date>", "Last day to include, as YYYY-MM-DD (UTC)")
    .option("--days <n>", "The last n days, today included")
    .addOption(
      new Option("--axis <axis>", "What to split by").choices(REPORT_AXES).default("total")
    );
  for (const { flags, kept, choices } of FILTER_FLAGS)
    report.addOption(filter(flags, kept, choices));
  return report
    .addOption(
      filter(
        "--unattributed [reason]",
        "work with no task, for this reason",
        UNATTRIBUTED_SELECTORS
      ).preset("any")
    )
    .option("--json", "Print a versioned JSON envelope instead of text", false);
}

const FAILED_REPORT = new Set<string>(["conflicting", "not-a-repository", "ambiguous"]);

type FailedReport = Extract<
  RequestReportResult,
  { status: "conflicting" | "not-a-repository" | "ambiguous" }
>;

function isFailedReport(result: RequestReportResult): result is FailedReport {
  return FAILED_REPORT.has(result.status);
}

function printReportOutcome(output: Output, result: RequestReportResult, json: boolean): void {
  if (isFailedReport(result)) {
    printUsageReport(output, result);
    output.exit(1);
  } else if (!json) {
    printUsageReport(output, result);
  } else {
    const envelope = result.status === "refused" ? REFUSED_ENVELOPE : reportEnvelopeOf(result);
    output.print(JSON.stringify(envelope, null, 2));
  }
}

export function configureReport(
  command: Command,
  { program, containerOf, requests }: TelemetrySurface
): void {
  declareReportOptions(command, requests).action(async (cmdOptions: ReportCommandOptions) => {
    const { output, projectRoot, runChecked } = commandOf(program, containerOf);
    await runChecked(
      () =>
        requests.parseReportFlags.execute({
          axis: cmdOptions.axis,
          from: cmdOptions.from,
          to: cmdOptions.to,
          days: cmdOptions.days,
          filters: cmdOptions,
          cwd: projectRoot,
        }),
      async (container, { request }) =>
        printReportOutcome(
          output,
          await container.telemetry.requestReport.execute(request),
          cmdOptions.json
        )
    );
  });
}
