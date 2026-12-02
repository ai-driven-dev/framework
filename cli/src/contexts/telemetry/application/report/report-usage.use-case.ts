import type { Environment } from "../../../../shared/ports/environment.js";
import type { Period } from "../../contract/period.js";
import {
  type AbsentAxis,
  type FilterFlag,
  NO_FILTERS,
  type ReportFilters,
} from "../../contract/report-filter.js";
import type { LeftOutReason } from "../../contract/repository-resolution.js";
import type { ReportAxis, UsageReport } from "../../contract/usage-report.js";
import { attribute } from "../../domain/report/attribution.js";
import { inPeriod, windowOf } from "../../domain/report/period.js";
import { conflictsOf, matchesFilter } from "../../domain/report/report-filter.js";
import { buildReport } from "../../domain/report/usage-report.js";
import { repositoryIdOf } from "../../domain/repository-identity.js";
import { MEASUREMENT_SWITCH, measurementRefused } from "../../domain/telemetry-consent.js";
import type { RepositoryLocator } from "../../ports/repository-locator.js";
import type { UsageLedger } from "../../ports/usage-ledger.js";
import type { IngestUsage, IngestUsageResult } from "../ingest-usage.use-case.js";
import { settleLedger } from "../ledger-upkeep.js";
import type { ReadDeclaredBindings } from "./read-declared-bindings.use-case.js";
import { type AmbiguousStart, resolvedFilters } from "./resolved-filters.js";

/** A repository is either typed or `--repository .`, never both. */
export type RequestedFilters =
  | (ReportFilters & { readonly here?: undefined })
  | (ReportFilters & { readonly repository: null; readonly here: string });

export interface ReportUsageRequest {
  readonly axis: ReportAxis;
  readonly period: Period;
  /** None given: every call of the period. */
  readonly filters?: RequestedFilters;
}

export interface ReportCoverage {
  /** Billed calls in the report's period. */
  readonly records: number;
  /** None of it has a day, so every report counts all of it. */
  readonly leftOut: Readonly<Record<LeftOutReason, number>>;
}

export interface ReportRun
  extends Pick<
    IngestUsageResult,
    | "filesRead"
    | "unrecognised"
    | "notStored"
    | "consentLogDamaged"
    | "oldestTranscriptAt"
    | "unreadable"
  > {
  /** Counted before the report settled them: a bounded report reads its period and the day on each side. */
  readonly skippedLedgerLines: number;
}

export type ReportUsageResult =
  | { readonly status: "refused" }
  /** Two flags given select on one axis, so together they would keep nothing. */
  | {
      readonly status: "conflicting";
      readonly flags: readonly [FilterFlag, FilterFlag];
      readonly absent: AbsentAxis | null;
    }
  /** `.` was asked for in a directory that names no repository. */
  | { readonly status: "not-a-repository" }
  /** A start two ids or more of the period share, all of them, sorted. */
  | AmbiguousStart
  | {
      readonly status: "reported";
      readonly period: Period;
      /** As resolved: a full id for a start or `.`, the start as typed when it names nothing. */
      readonly filters: ReportFilters;
      readonly report: UsageReport;
      readonly coverage: ReportCoverage;
      readonly run: ReportRun;
    };

interface ReportUsageDeps {
  /** Only its run is used: whatever it found is the report's `run`, never a figure. */
  readonly ingest: Pick<IngestUsage, "execute">;
  readonly ledger: UsageLedger;
  readonly declared: ReadDeclaredBindings;
  readonly locator: RepositoryLocator;
  readonly environment: Environment;
}

/** The ledger holds facts only: attribution is worked out here every time, so a later declaration moves earlier work. A bounded period reads and settles only its partitions (see `windowOf`); flags on one axis are refused before anything is read, and no git is run either. */
export class ReportUsage {
  constructor(private readonly deps: ReportUsageDeps) {}

  async execute(request: ReportUsageRequest): Promise<ReportUsageResult> {
    const { here, ...asked }: RequestedFilters = request.filters ?? NO_FILTERS;
    const [conflict] = conflictsOf(asked);
    if (conflict !== undefined) {
      return { status: "conflicting", flags: conflict, absent: asked.absent };
    }
    if (measurementRefused(this.deps.environment.get(MEASUREMENT_SWITCH))) {
      return { status: "refused" };
    }
    const located = here === undefined ? undefined : await this.repositoryIn(here);
    if (located === null) return { status: "not-a-repository" };
    const ingested = await this.deps.ingest.execute();
    const { held, leftOut } = await this.settled(request.period);
    const records = held.records.filter((record) => inPeriod(record.at, request.period));
    const filters = resolvedFilters(records, asked, located);
    if ("status" in filters) return filters;
    const { facts, person } = await this.deps.declared.execute();
    const selected = records.filter((record) =>
      matchesFilter({ filters, record, attribution: attribute(record, facts), person })
    );
    return {
      status: "reported",
      period: request.period,
      filters,
      report: buildReport({ records: selected, facts, person, axis: request.axis }),
      coverage: { records: records.length, leftOut },
      run: { ...runOf(ingested), skippedLedgerLines: held.skippedLines },
    };
  }

  private async settled(period: Period) {
    const { ledger } = this.deps;
    const [held, leftOut] = await ledger.exclusively(async () => [
      await settleLedger(ledger, windowOf(period)),
      await ledger.leftOut.counts(),
    ]);
    return { held, leftOut };
  }

  /** The repository a directory is in, named as ingest names it; `null` when it names none. */
  private async repositoryIn(dir: string): Promise<string | null> {
    const located = await this.deps.locator.locate(dir);
    return located.status === "repository" ? repositoryIdOf(located) : null;
  }
}

const runOf = ({
  filesRead,
  unrecognised,
  notStored,
  consentLogDamaged,
  oldestTranscriptAt,
  unreadable,
}: IngestUsageResult) => ({
  filesRead,
  unrecognised,
  notStored,
  consentLogDamaged,
  oldestTranscriptAt,
  unreadable,
});
