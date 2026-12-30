import type { RegistrationIssue } from "../../contexts/host-registration/contract/registration-issue.js";
import type {
  MachineInstallationView,
  ReadMachineInstallation,
} from "../../contexts/installation/application/doctor/read-machine-installation.use-case.js";
import { UserScopeFilterUnsupportedError } from "../orchestration.error.js";
import type { CheckRegistration } from "./check-registration.use-case.js";

export interface RunUserScopeDoctorRequest {
  projectRoot: string;
  tool?: string;
  plugin?: string;
}

export interface RunUserScopeDoctorReport {
  registered(machine: MachineInstallationView): void;
}

/** Registrations against the user manifest; nothing registered answers `null`. */
export class RunUserScopeDoctor {
  constructor(
    private readonly machine: Pick<ReadMachineInstallation, "execute">,
    private readonly registrations: Pick<CheckRegistration, "execute">
  ) {}

  async execute(
    { projectRoot, tool, plugin }: RunUserScopeDoctorRequest,
    report: RunUserScopeDoctorReport
  ): Promise<RegistrationIssue[] | null> {
    // `--plugin` has nothing to narrow at user scope: refused, not silently discarded.
    if (plugin !== undefined) {
      throw new UserScopeFilterUnsupportedError("--plugin", "doctor --plugin <name>");
    }
    const machine = await this.machine.execute();
    if (machine === null) return null;
    report.registered(machine);
    return this.registrations.execute({
      projectRoot,
      allowedIds: tool === undefined ? null : new Set([tool]),
      globalInstall: true,
    });
  }
}
