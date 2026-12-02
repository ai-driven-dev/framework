import { join } from "node:path";
import type { PrivateStorage } from "../../../../../shared/ports/private-storage.js";
import {
  type ConsentEvent,
  type ConsentRecords,
  parseConsentRecords,
  renderConsentEvent,
} from "../../../domain/consent/consent-history.js";
import type { ConsentHistory } from "../../../ports/consent-history.js";
import { readTextIfPresent } from "../../reading/text-file.js";

/** Not kept in the clone, so it outlives it, and goes with the ledger on `forget`; the plugin's hooks append to it to close an interval. */
export class ConsentHistoryAdapter implements ConsentHistory {
  private readonly path: string;

  constructor(
    private readonly ledgerDir: string,
    private readonly storage: PrivateStorage
  ) {
    this.path = join(ledgerDir, "consents.jsonl");
  }

  async read(): Promise<ConsentRecords> {
    return parseConsentRecords(await readTextIfPresent(this.path));
  }

  async append(event: ConsentEvent): Promise<void> {
    await this.storage.ensureDirectory(this.ledgerDir);
    await this.dropUnterminatedTail();
    await this.storage.append(this.path, `${renderConsentEvent(event)}\n`);
  }

  /** The generic append would end an unterminated last line with a newline, turning it into damage; cut off, it leaves nothing to refuse. */
  private async dropUnterminatedTail(): Promise<void> {
    const text = await readTextIfPresent(this.path);
    if (text === null) return;
    const terminated = text.slice(0, text.lastIndexOf("\n") + 1);
    if (terminated !== text) await this.storage.replace(this.path, terminated);
  }
}
