import type { AttributionFacts } from "../../domain/report/attribution.js";
import type { BindingSnapshotStore } from "../../ports/bindings/binding-snapshot-store.js";
import type { SessionBindingStore } from "../../ports/bindings/session-binding-store.js";
import type { PersonIdentityStore } from "../../ports/identity/person-identity-store.js";

/** Read whole, never narrowed to a period. */
export class ReadDeclaredBindings {
  constructor(
    private readonly sessions: SessionBindingStore,
    private readonly snapshots: BindingSnapshotStore,
    private readonly identity: PersonIdentityStore
  ) {}

  async execute(): Promise<{ readonly facts: AttributionFacts; readonly person: string | null }> {
    const facts = {
      declarations: await this.sessions.declarations(),
      carries: await this.sessions.carries(),
      branches: await this.snapshots.history(),
    };
    return { facts, person: await this.identity.read() };
  }
}
