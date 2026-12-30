import { isAbsolute } from "node:path";
import { describe, expect, it } from "vitest";
import type { AiTool, IdeToolConfig } from "../../../../src/contexts/tools/domain/profile.js";
import { isProfileSectionKey } from "../../../../src/contexts/tools/domain/profile.js";
import { AgentsSection } from "../../../../src/contexts/tools/domain/sections/agents-section.js";
import { CommandsSection } from "../../../../src/contexts/tools/domain/sections/commands-section.js";
import { RulesSection } from "../../../../src/contexts/tools/domain/sections/rules-section.js";
import {
  artifactPath,
  hooksFilePath,
} from "../../../../src/shared/domain/materialization/artifact-path.js";
import type {
  ArtifactContract,
  ToolBuildContract,
} from "../../../../src/shared/domain/materialization/build-contract.js";
import { applyLinkSyntax } from "../../../../src/shared/domain/materialization/link-syntax.js";
import type { translatePlugin } from "./translate-plugin.builder.js";

/** What a conformance check is told about one profile and the registration it sits in. */
export interface ConformanceSubject {
  readonly profile: AiTool | IdeToolConfig;
  readonly registration: readonly (AiTool | IdeToolConfig)[];
  /** What translates a plugin for the profile: the engine's, unless a proof swaps it. */
  readonly translate?: typeof translatePlugin;
}

/** A check is a pure assertion, so a proof can run it against a subject built to break it. */
export interface ConformanceCheck<S> {
  readonly title: string;
  readonly holds: (subject: S) => void | Promise<void>;
}

/** The only place a capability is read from a profile whose capabilities are `unknown`. */
export function capability<T>(
  profile: AiTool,
  key: string,
  type: abstract new (...args: never[]) => T
): T | undefined {
  if (!isProfileSectionKey(key)) return undefined;
  const value: unknown = profile.section(key);
  return value instanceof type ? value : undefined;
}

const SAMPLE_PATHS: Readonly<Record<string, string>> = {
  skills: "aidd/SKILL.md",
  agents: "x.md",
  commands: "04_code/implement.md",
  rules: "x.md",
  mcp: ".mcp.json",
  hooks: "hooks/hooks.json",
};

const PLUGIN_ROOT_TOKEN = /^\$\{[A-Z_]+\}$/u;

/** A profile the registration assembled, which alone answers for its host's own CLI. */
interface HostCliAnswering {
  nativeActivation(): { cliShape(): { unattendedGitCatalog?: unknown } } | undefined;
}

function isAssembled(profile: AiTool): profile is AiTool & HostCliAnswering {
  return "nativeActivation" in profile;
}

export function contractsOf(profile: AiTool): ToolBuildContract[] {
  const { marketplace, flat } = profile.buildContracts ?? {};
  return [marketplace?.(), flat?.()].filter((contract) => contract !== undefined);
}

function supportedArtifacts(
  contract: ToolBuildContract
): [string, Extract<ArtifactContract, { supported: true }>][] {
  return Object.entries(contract.artifacts).flatMap(([name, artifact]) =>
    artifact.supported ? [[name, artifact]] : []
  );
}

export function aiCheck<S extends ConformanceSubject = ConformanceSubject>(
  title: string,
  holds: (profile: AiTool, subject: S) => void | Promise<void>
): ConformanceCheck<S> {
  return {
    title,
    holds: (subject) =>
      subject.profile.kind === "ai" ? holds(subject.profile, subject) : undefined,
  };
}

function expectRelative(path: string, what: string): void {
  expect(isAbsolute(path) || path.split("/").includes(".."), `${what}: ${path}`).toBe(false);
}

function installedPaths(profile: AiTool): string[] {
  return [
    capability(profile, "commands", CommandsSection)?.buildInstallPath(SAMPLE_PATHS.commands),
    capability(profile, "rules", RulesSection)?.buildInstallPath(SAMPLE_PATHS.rules),
    capability(profile, "agents", AgentsSection)?.buildInstallPath(SAMPLE_PATHS.agents),
  ].filter((path) => typeof path === "string");
}

function flatPathsUnderDirectory(contract: ToolBuildContract): string[] {
  const { agents, hooks } = contract.artifacts;
  return [
    agents.supported ? artifactPath(agents, "plug", SAMPLE_PATHS.agents) : "",
    hooks.supported ? artifactPath(hooks, "plug", SAMPLE_PATHS.hooks) : "",
    hooks.supported && hooks.hooksFile !== undefined ? hooksFilePath(hooks.hooksFile, "plug") : "",
  ].filter((path) => path !== "");
}

const NUMBERED_COMMAND = "04_code/implement.md";

function expectNumberedCommandsRouted(profile: AiTool): void {
  const commands = capability(profile, "commands", CommandsSection);
  const routed = `${profile.directory}commands/aidd/04/implement.md`;
  if (commands?.buildInstallPath(NUMBERED_COMMAND) !== routed) return;
  const reference = `${profile.directory}commands/${NUMBERED_COMMAND}`;
  for (const written of [reference, `@${reference}`]) {
    const expected = written.startsWith("@") ? `@${routed}` : routed;
    expect(applyLinkSyntax(written, profile.linkSyntax), `${profile.toolId}: ${written}`).toBe(
      expected
    );
  }
}

export const PROFILE_CHECKS: readonly ConformanceCheck<ConformanceSubject>[] = [
  {
    title: "is registered once, under its own id",
    holds: ({ profile, registration }) => {
      expect(registration.filter((other) => other.toolId === profile.toolId)).toHaveLength(1);
    },
  },
  {
    title: "declares its directory relative, ending in /",
    holds: ({ profile }) => {
      expectRelative(profile.directory, "directory");
      expect(profile.directory.endsWith("/"), profile.directory).toBe(true);
    },
  },
  aiCheck("has a well-formed shape", (profile) => {
    expect(profile.toolSuffix.startsWith(".")).toBe(true);
    expect(Array.isArray(profile.linkSyntax)).toBe(true);
    expect(profile.signalDir === null || typeof profile.signalDir === "string").toBe(true);
  }),
  aiCheck(
    "computes every path relative, and keeps commands, rules, agents and flat hooks under its directory",
    (profile) => {
      for (const path of installedPaths(profile)) {
        expectRelative(path, "installed path");
        expect(path.startsWith(profile.directory), `outside ${profile.directory}: ${path}`).toBe(
          true
        );
      }
      for (const contract of contractsOf(profile)) {
        for (const [name, artifact] of supportedArtifacts(contract)) {
          expectRelative(artifactPath(artifact, "plug", SAMPLE_PATHS[name] ?? "x"), `${name} path`);
        }
      }
      const flat = profile.buildContracts?.flat?.();
      for (const path of flat === undefined ? [] : flatPathsUnderDirectory(flat)) {
        expect(path.startsWith(profile.directory), `outside ${profile.directory}: ${path}`).toBe(
          true
        );
      }
    }
  ),
  aiCheck("gives every supported artifact a non-empty path", (profile) => {
    for (const contract of contractsOf(profile)) {
      for (const [name, artifact] of supportedArtifacts(contract)) {
        expect(artifactPath(artifact, "plug", SAMPLE_PATHS[name] ?? "x"), name).not.toBe("");
      }
    }
  }),
  aiCheck("says why each artifact it does not ship is not shipped", (profile) => {
    for (const contract of contractsOf(profile)) {
      for (const [name, artifact] of Object.entries(contract.artifacts)) {
        if (!artifact.supported) expect(artifact.reason, name).not.toBe("");
      }
    }
  }),
  aiCheck("is reachable by at least one build", (profile) => {
    if (profile.plugins() === null) return;
    expect(Object.keys(profile.buildContracts ?? {}).length).toBeGreaterThan(0);
  }),
  aiCheck("is probed where it publishes a marketplace", (profile) => {
    const marketplace = profile.buildContracts?.marketplace?.();
    if (marketplace === undefined || marketplace.buildMarketplaceCatalog === null) return;
    expect(profile.distributionPaths("marketplace").length).toBeGreaterThan(0);
  }),
  aiCheck("builds a marketplace when its host takes an unattended Git catalog", (profile) => {
    if (
      !isAssembled(profile) ||
      profile.nativeActivation()?.cliShape().unattendedGitCatalog === undefined
    )
      return;
    expect(profile.buildContracts?.marketplace).toBeDefined();
  }),
  aiCheck("probes its plugin manifest when its host takes an unattended Git catalog", (profile) => {
    if (
      !isAssembled(profile) ||
      profile.nativeActivation()?.cliShape().unattendedGitCatalog === undefined
    )
      return;
    expect(profile.distributionPaths("manifest").length).toBeGreaterThan(0);
  }),
  aiCheck(
    "declares a hosted model variant only where its host takes an unattended Git catalog",
    (profile) => {
      if (profile.agentModels()?.hostedVariant() === undefined || !isAssembled(profile)) return;
      expect(profile.nativeActivation()?.cliShape().unattendedGitCatalog).toBeDefined();
    }
  ),
  aiCheck("lets its flat build carry hooks exactly when it accepts them", (profile) => {
    const plugins = profile.plugins();
    const flat = profile.buildContracts?.flat?.();
    if (plugins?.kind !== "flat" || flat === undefined) return;
    expect(flat.artifacts.hooks.supported).toBe(plugins.hooksAcceptance().accepts);
  }),
  aiCheck("lets its flat build carry the commands its flat install writes", (profile) => {
    const flat = profile.buildContracts?.flat?.();
    if (profile.plugins()?.kind !== "flat" || flat === undefined) return;
    if (capability(profile, "commands", CommandsSection) === undefined) return;
    expect(flat.artifacts.commands?.supported).toBe(true);
  }),
  aiCheck("names a variable, never a path", (profile) => {
    const plugins = profile.plugins();
    if (plugins?.kind !== "native") return;
    expect(plugins.rootToken()).toMatch(PLUGIN_ROOT_TOKEN);
  }),
  aiCheck("writes its own token into a marketplace build", (profile) => {
    const plugins = profile.plugins();
    const marketplace = profile.buildContracts?.marketplace?.();
    if (plugins?.kind !== "native" || marketplace === undefined) return;
    expect(marketplace.pluginRootToken ?? null).toBe(plugins.rootToken());
  }),
  aiCheck("writes no token into a flat build", (profile) => {
    const flat = profile.buildContracts?.flat?.();
    if (flat === undefined) return;
    expect(flat.pluginRootToken).toBeUndefined();
  }),
  aiCheck("declares a plugins capability", (profile) => {
    expect(profile.plugins()).not.toBeNull();
  }),
  aiCheck("settles several candidate config files as its mcp config declares", async (profile) => {
    const config = profile.section("mcp")?.config;
    if (config === undefined) return;
    const candidates: string[] = [];
    const fallback = await config.resolveOutputPath(async (path) => {
      candidates.push(path);
      return false;
    });
    const only =
      (...planted: string[]) =>
      async (path: string) =>
        planted.includes(path);
    for (const path of candidates) {
      expect(await config.resolveOutputPath(only(path)), path).toBe(path);
    }
    if (candidates.length === 0) return;
    expect(candidates).toContain(fallback);
    const [first] = candidates;
    const all = await config
      .resolveOutputPath(only(...candidates))
      .catch((error: unknown) => error);
    if (all !== first) {
      expect(all).toMatchObject({ code: "dual-config", toolId: profile.toolId });
    }
  }),
  aiCheck("asks, in each settings file, for a registered tool", (profile, { registration }) => {
    const registered = registration.map((other) => other.toolId);
    for (const file of profile.settingsFiles()) {
      expect(file.appliesWith((toolId) => registered.some((id) => id === toolId))).toBe(true);
    }
  }),
  aiCheck("routes a numbered command and its references to the same folder", (profile) => {
    expectNumberedCommandsRouted(profile);
  }),
  aiCheck("names a numbered command after its phase and keeps only what it reads", (profile) => {
    const commands = capability(profile, "commands", CommandsSection);
    if (commands === undefined) return;
    const source = { name: "implement", description: "Implement a plan", model: "sonnet" };
    const converted = commands.convertFrontmatter(source, NUMBERED_COMMAND);
    expect(converted).toMatchObject({ name: "aidd:04:implement", description: "Implement a plan" });
    expect(converted).not.toHaveProperty("model");
  }),
];

export function describeProfileConformance(
  profile: AiTool | IdeToolConfig,
  registration: readonly (AiTool | IdeToolConfig)[]
): void {
  describe(profile.toolId, () => {
    for (const check of PROFILE_CHECKS) {
      it(check.title, () => check.holds({ profile, registration }));
    }
  });
}
