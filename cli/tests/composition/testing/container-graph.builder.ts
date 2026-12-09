import { join } from "node:path";
import { vi } from "vitest";
import { containerFactory } from "../../../src/composition/container.js";
import { nativeRegistrationsOf } from "../../../src/composition/contexts/host-registration.js";
import { REGISTERED_PROFILES } from "../../../src/composition/tool-profiles/index.js";
import { RecordedPlugin } from "../../../src/contexts/installation/domain/plugins/recorded-plugin.js";
import type { Output } from "../../../src/presentation/terminal/output.model.js";
import type { Scope } from "../../../src/shared/domain/scope.js";
import type { catalogOf } from "../../shared/testing/catalog-of.builder.js";

export const containerOf = (
  projectRoot: string,
  options: Parameters<ReturnType<typeof containerFactory>>[1],
  output: Output | undefined,
  tools: ReturnType<typeof catalogOf>
) =>
  containerFactory(tools)(projectRoot, { environment: machineEnvironment(), ...options }, output);

export const SAMPLE_MARKETPLACE = join(
  process.cwd(),
  "tests/fixtures/framework/marketplace-sample"
);

export function declaredHostVariables(): readonly string[] {
  const asked = new Set<string>();
  const record = (name: string) => {
    asked.add(name);
    return undefined;
  };
  for (const activation of nativeRegistrationsOf(REGISTERED_PROFILES).values()) {
    activation.pluginRegistryAt("/home", record);
    activation.marketplaceRegistryAt("/home", record);
    activation.pluginCacheRoot("/home", record);
    activation.userSettingsFile("/home", record);
  }
  return [...asked];
}

export const machineEnvironment = (): NodeJS.ProcessEnv => ({
  ...process.env,
  ...Object.fromEntries(declaredHostVariables().map((name) => [name, undefined])),
});

// `HOME` alone only sandboxes POSIX; Windows reads `USERPROFILE` and `APPDATA`.
export function stubMachineEnv(root: string): void {
  const home = join(root, "home");
  vi.stubEnv("HOME", home);
  vi.stubEnv("USERPROFILE", home);
  vi.stubEnv("APPDATA", join(home, "AppData", "Roaming"));
  vi.stubEnv("AIDD_USER_CONFIG_DIR", join(root, "user-config"));
  vi.stubEnv("PATH", join(root, "no-binaries"));
  vi.stubEnv("AIDD_TOKEN", undefined);
  vi.stubEnv("GH_TOKEN", undefined);
  vi.stubEnv("GITHUB_TOKEN", undefined);
}

export const aPlugin = (scope: Scope, extra: { mcpEntries?: Record<string, string> } = {}) =>
  RecordedPlugin.fromJSON({
    name: "aidd-dev",
    source: { kind: "github", repo: "ai-driven-dev/framework" },
    version: "1.0.0",
    strict: true,
    files: {},
    scope,
    ...extra,
  });
