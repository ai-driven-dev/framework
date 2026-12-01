import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  type HostCall,
  hostHome,
  isHostAvailable,
  spawnHost,
} from "../../../../src/contexts/host-registration/infrastructure/host-process.js";

vi.mock("node:child_process", () => ({
  spawnSync: vi.fn(),
}));

const mockSpawnSync = vi.mocked(spawnSync);
const OWN = { binary: "probe-tool", context: { env: { PATH: "/own/bin" }, home: "/own/home" } };
const CALL: HostCall = { args: ["plugin", "list"], stdio: ["ignore", "pipe", "pipe"] };

describe("a host binary run in an environment of its own", () => {
  let dir: string | undefined;
  const previousPath = process.env.PATH;

  afterEach(() => {
    mockSpawnSync.mockReset();
    process.env.PATH = previousPath;
    if (dir !== undefined) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it("is spawned with that environment alone", () => {
    spawnHost(OWN, CALL);

    expect(mockSpawnSync).toHaveBeenCalledWith(
      "probe-tool",
      ["plugin", "list"],
      expect.objectContaining({ env: OWN.context.env })
    );
  });

  it("is spawned with the machine's own environment when it has none", () => {
    spawnHost({ binary: "probe-tool" }, CALL);

    expect(mockSpawnSync.mock.calls[0]?.[2]).not.toHaveProperty("env");
  });

  it("is found on the PATH of that environment, not the machine's", () => {
    dir = mkdtempSync(join(tmpdir(), "aidd-bin-"));
    writeFileSync(join(dir, "probe-tool"), "#!/bin/sh\n", { mode: 0o755 });
    process.env.PATH = "/nowhere";

    expect(
      isHostAvailable({ binary: "probe-tool", context: { env: { PATH: dir }, home: "/h" } })
    ).toBe(true);
    expect(isHostAvailable({ binary: "probe-tool" })).toBe(false);
  });

  it("reads and writes the home it is given, else the machine's", () => {
    expect(hostHome(OWN)).toBe("/own/home");
    expect(hostHome({ binary: "probe-tool" })).toBe(homedir());
  });
});
