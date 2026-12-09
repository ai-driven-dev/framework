import type { ToolId } from "../../../shared/domain/tool.js";
import type { RegistrationRecordData } from "../domain/record/registration-record.js";

export interface RegistrationRecordRepository {
  load(): Promise<Map<ToolId, RegistrationRecordData>>;
  /** Saving none removes what was kept. */
  save(records: ReadonlyMap<ToolId, RegistrationRecordData>): Promise<void>;
}
