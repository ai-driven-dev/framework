import type { Environment } from "../ports/environment.js";

/** Reads at call time: an e2e run sets its switches in the spawned child after construction. */
export class EnvironmentAdapter implements Environment {
  constructor(private readonly env: NodeJS.ProcessEnv) {}

  get(name: string): string | undefined {
    return this.env[name];
  }
}
