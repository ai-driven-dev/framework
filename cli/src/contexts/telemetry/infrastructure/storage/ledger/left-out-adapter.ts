import { createHash } from "node:crypto";
import { join } from "node:path";
import type { PrivateStorage } from "../../../../../shared/ports/private-storage.js";
import type { LeftOutReason } from "../../../contract/repository-resolution.js";
import { linesIn } from "../../../domain/read-back.js";
import { compareText } from "../../../domain/text-order.js";
import type { LeftOutEntry, LeftOutStore } from "../../../ports/usage-ledger.js";
import { readTextIfPresent } from "../../reading/text-file.js";

/** A line this version does not know is kept and not counted. Written under the ledger's lock. */
export class LeftOutAdapter implements LeftOutStore {
  private readonly path: string;

  constructor(
    private readonly dir: string,
    private readonly storage: PrivateStorage
  ) {
    this.path = join(dir, "left-out.txt");
  }

  async add(entries: readonly LeftOutEntry[]): Promise<void> {
    const held = (await readTextIfPresent(this.path)) ?? "";
    const named = entries.map(
      ({ reason, of }) =>
        `${reason} ${createHash("sha256").update(`${reason}\u0000${of}`).digest("hex").slice(0, 32)}`
    );
    const lines = [...new Set([...held.split("\n").filter(Boolean), ...named])].sort(compareText);
    const content = lines.map((line) => `${line}\n`).join("");
    if (content === held) return;
    await this.storage.ensureDirectory(this.dir);
    await this.storage.replace(this.path, content);
  }

  async counts(): Promise<Readonly<Record<LeftOutReason, number>>> {
    const lines = linesIn(await readTextIfPresent(this.path));
    const count = (reason: LeftOutReason) =>
      lines.filter((line) => line.startsWith(`${reason} `)).length;
    return {
      undated: count("undated"),
      unrecognised: count("unrecognised"),
      requestless: count("requestless"),
    };
  }
}
