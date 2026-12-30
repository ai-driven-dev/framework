import { appendFile, mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SessionBindingStoreAdapter } from "../../../../src/contexts/telemetry/infrastructure/storage/declarations/session-binding-store-adapter.js";
import { machinePrivateStorage } from "../../../shared/testing/machine-private-storage.builder.js";
import { removeTree } from "../../../shared/testing/remove-tree.builder.js";
import { InMemorySessions } from "../testing/in-memory-sessions.fake.js";
import {
  describeSessionBindingStoreContract,
  type SessionBindingSubject,
} from "../testing/session-binding-store.contract.js";

describeSessionBindingStoreContract(
  "the in-memory store",
  async (): Promise<SessionBindingSubject> => {
    const store = new InMemorySessions();
    return {
      store,
      seedCarry: async (carry) => {
        store.carried.push(carry);
      },
      dispose: async () => undefined,
    };
  }
);

describeSessionBindingStoreContract(
  "the store on a temp dir",
  async (): Promise<SessionBindingSubject> => {
    const root = await mkdtemp(join(tmpdir(), "aidd-sessions-contract-"));
    const dir = join(root, "bindings");
    return {
      store: new SessionBindingStoreAdapter(dir, machinePrivateStorage()),
      seedCarry: async (carry) => {
        await mkdir(dir, { recursive: true });
        await appendFile(join(dir, "carries.jsonl"), `${JSON.stringify(carry)}\n`);
      },
      dispose: () => removeTree(root),
    };
  }
);
