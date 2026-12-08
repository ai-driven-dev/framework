import { hostLocationOf, userConfigDirOf } from "../../../src/composition/user-config-dir.js";

export const ambientLocation = () => hostLocationOf((name) => process.env[name]);

export function ambientUserConfigDir(): string {
  const { env, home } = ambientLocation();
  return userConfigDirOf(env, home());
}
