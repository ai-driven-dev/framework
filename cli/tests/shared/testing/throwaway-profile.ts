import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { removeTreeSync } from "./remove-tree.builder.js";

/** Set in the main process: a worker's env never reaches `os.homedir()`. */
export function setup(): () => void {
  const home = mkdtempSync(join(tmpdir(), "aidd-test-profile-"));
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  process.env.APPDATA = join(home, "AppData", "Roaming");
  for (const key of ["AIDD_USER_CONFIG_DIR", "AIDD_TELEMETRY_DIR", "XDG_CONFIG_HOME"])
    delete process.env[key];
  return () => removeTreeSync(home);
}
