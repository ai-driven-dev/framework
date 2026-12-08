import { registrationRecordStore } from "../../../../src/composition/contexts/machine-claims.js";
import { coOwnedIn } from "../../../../src/composition/shared.js";
import type { ManifestFileDeps } from "../../../../src/contexts/installation/infrastructure/manifest-file-io.js";
import { atomicWriteFile } from "../../../../src/shared/infrastructure/atomic-write.js";
import type { AtomicWrite } from "../../../../src/shared/ports/file-writer.js";
import {
  registeredTools,
  resolveRegisteredToolId,
} from "../../../shared/testing/registered-tools.builder.js";

/** A test replacing the writer replaces it for the manifest and the records alike. */
export function manifestFileDeps(
  recordDir: () => string,
  atomicWriter: AtomicWrite = atomicWriteFile
): ManifestFileDeps {
  const files = {
    atomicWriter,
    resolveToolId: resolveRegisteredToolId,
    coOwned: coOwnedIn(registeredTools()),
  };
  return { ...files, records: registrationRecordStore(recordDir, files) };
}
