import { cloneKey } from "../domain/consent/clone-identity.js";
import { closeEvent } from "../domain/consent/consent-history.js";
import { ConsentLog } from "../domain/consent/consent-log.js";
import { RememberedResolutions } from "../domain/remembered-resolutions.js";
import { tokenOf } from "../domain/telemetry-consent.js";
import type { ConsentHistory } from "../ports/consent-history.js";
import type { ConsentSource } from "../ports/consent-source.js";
import type { ResolutionStore } from "../ports/resolution-store.js";
import type { ResolutionRun, StartResolutionRun } from "./resolution-run.js";

interface DirectoryResolverDeps {
  readonly consentSource: ConsentSource;
  readonly store: ResolutionStore;
  readonly history: ConsentHistory;
  readonly startRun: StartResolutionRun;
  readonly now: () => Date;
}

/** A clone is told from another at the same path by its identity, never its path or remote. */
/** Its key is not asked at the call: the intervals decide, closed once the key stops naming one. */
export class DirectoryResolver {
  constructor(private readonly deps: DirectoryResolverDeps) {}

  /** Every open interval is looked at first, so a clone that stopped consenting is closed. */
  async execute<T>(work: (run: ResolutionRun) => Promise<T>): Promise<T> {
    const remembered = new RememberedResolutions(await this.deps.store.load());
    const { consents, unreadable } = await this.observeOpenConsents();
    const run = this.deps.startRun({ remembered, consents, unreadable });
    const done = await work(run);
    if (run.learned.changed) await this.deps.store.save(run.learned.sightings);
    return done;
  }

  /** A path with nothing stays open; an unreadable git config is neither kept nor closed. */
  private async observeOpenConsents(): Promise<{
    consents: ConsentLog;
    unreadable: ReadonlySet<string>;
  }> {
    let consents = await this.consentLog();
    const unreadable = new Set<string>();
    for (const interval of consents.openIntervals()) {
      const reading = await this.deps.consentSource.readClone(interval.clone);
      if (reading.kind === "unreadable") {
        unreadable.add(cloneKey(interval.clone));
        continue;
      }
      if (reading.kind === "absent") continue;
      if (tokenOf(reading) !== interval.token) {
        await this.deps.history.append(closeEvent(interval.token, this.deps.now()));
        consents = await this.consentLog();
      }
    }
    return { consents, unreadable };
  }

  private async consentLog(): Promise<ConsentLog> {
    return new ConsentLog(await this.deps.history.read());
  }
}
