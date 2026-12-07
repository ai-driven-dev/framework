import type { EnvironmentReader } from "../../../tools/contract/home-path.js";

/** The OS home directory a user-scope plugin's files sit under, and the variables that move a host's. */
export interface UserHome {
  readonly dir: () => string;
  readonly readEnvironment: EnvironmentReader;
}
