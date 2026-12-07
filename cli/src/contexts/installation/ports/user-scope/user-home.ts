import type { Environment } from "../../../../shared/ports/environment.js";

/** The OS home directory a user-scope plugin's files sit under, and the variables that move a host's. */
export interface UserHome {
  readonly dir: () => string;
  readonly environment: Environment;
}
