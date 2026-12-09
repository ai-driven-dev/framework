import type { PluginServerSession } from "./plugin-server-session.js";

/** Stopped when `use` settles, however it settles, so a caller cannot leave one running. */
export interface HostPluginServer {
  /** Whether the host's binary is on the PATH. Never throws. */
  isAvailable(): boolean;
  withSession<T>(use: (session: PluginServerSession) => Promise<T>): Promise<T>;
}
