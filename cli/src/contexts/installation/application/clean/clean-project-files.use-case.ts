import type { RecordedPlugin } from "../../domain/plugins/recorded-plugin.js";
import type { ProjectPluginIntegration } from "../../ports/tool-sections.js";
import type { RemoveProjectFiles } from "../removal/project/remove-project-files.use-case.js";
import type { AssertProjectRemovable } from "./assert-project-removable.use-case.js";
import type { PlanProjectClean } from "./plan-project-clean.use-case.js";
import type { ProjectCleanPlan, ProjectCleanRecords } from "./project-clean-plan.js";

/** What a project clean asks of the machine, answered where each one lives. */
export interface ProjectCleanAsks {
  /** The one resolver for the OS home directory a clean ever calls. */
  readonly homeDir: () => string;
  /** Read-only proof that a plugin's MCP entries can be removed from the project. */
  readonly assertMcpRemovable: (
    plugin: RecordedPlugin,
    tool: ProjectPluginIntegration,
    projectRoot: string
  ) => Promise<void>;
}

export interface CleanProjectFilesRequest {
  kind: "plan";
  /** What the host registration says of the registrations this project recorded. */
  records: ProjectCleanRecords;
}

export interface AssertProjectRemovableRequest {
  kind: "assert-removable";
  projectRoot: string;
  force: boolean;
}

export interface RemoveProjectFilesRequest {
  kind: "remove";
  projectRoot: string;
  force: boolean;
}

export type AnyCleanProjectFilesRequest =
  | CleanProjectFilesRequest
  | AssertProjectRemovableRequest
  | RemoveProjectFilesRequest;

/** What CleanProjectFiles is built from. */
export interface CleanProjectFilesDeps {
  readonly assertProjectRemovable: AssertProjectRemovable;
  readonly removeProjectFiles: RemoveProjectFiles;
  readonly planProjectClean: PlanProjectClean;
}

/** Undoing the host's registration and releasing the machine claims are the caller's. */
export class CleanProjectFiles {
  constructor(private readonly deps: CleanProjectFilesDeps) {}

  async execute(command: CleanProjectFilesRequest): Promise<ProjectCleanPlan | null>;
  async execute(command: AssertProjectRemovableRequest): Promise<void>;
  async execute(command: RemoveProjectFilesRequest): Promise<number>;
  async execute(command: AnyCleanProjectFilesRequest): Promise<unknown> {
    switch (command.kind) {
      case "plan":
        return this.deps.planProjectClean.execute(command.records);
      case "assert-removable":
        return this.deps.assertProjectRemovable.execute(command);
      case "remove":
        return this.deps.removeProjectFiles.execute(command.projectRoot, command.force);
    }
  }
}
