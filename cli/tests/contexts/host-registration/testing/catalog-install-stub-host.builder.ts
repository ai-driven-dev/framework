import { chmod, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** The host binary's name on the narrowed `PATH` a stub host is put on. */
export const STUB_HOST_BINARY = "probe-host";

/** A `#!/bin/sh` host: every call exits 1 with a reason when it refuses, else exits 0, and prints
 * `listing` for `plugin list --json`. Windows runs no such script. */
export async function writeStubHost(
  dir: string,
  behaviour: { refuses: boolean; listing: string }
): Promise<void> {
  // Shell builtins only: the stub runs on a PATH that holds nothing but itself.
  const script = behaviour.refuses
    ? "#!/bin/sh\necho 'refused' >&2\nexit 1\n"
    : [
        "#!/bin/sh",
        'if [ "$1 $2 $3" = "plugin list --json" ]; then',
        `  while IFS= read -r line || [ -n "$line" ]; do printf '%s\\n' "$line"; done < '${join(dir, "listing.json")}'`,
        "fi",
        "exit 0",
        "",
      ].join("\n");
  await writeFile(join(dir, "listing.json"), behaviour.listing);
  await writeFile(join(dir, STUB_HOST_BINARY), script);
  await chmod(join(dir, STUB_HOST_BINARY), 0o755);
}
