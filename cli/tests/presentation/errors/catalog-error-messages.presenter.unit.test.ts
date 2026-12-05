import { describe, expect, it } from "vitest";
import {
  CatalogRefRaceError,
  CatalogRemoteError,
  CatalogTagConflictError,
  CatalogTagMissingError,
  ComponentReleaseTagError,
  HostedCatalogNameError,
  InvalidMarketplaceScopeError,
  InvalidReleaseVersionError,
  MalformedMarketplaceCatalogError,
  MarketplaceAlreadyRegisteredError,
  MarketplaceNotFoundError,
  PluginFetchError,
  PluginNotInMarketplaceError,
  PluginVersionMissingError,
  ReleaseBuiltOnOlderHistoryError,
  SharedMarketplaceRemovalError,
  UnreadableMarketplaceRegistryError,
  UntaggedStableTipError,
} from "../../../src/contexts/distribution/contract/distribution.error.js";
import {
  CapabilityConfigError,
  CategoryMismatchError,
  DualConfigError,
  DuplicateToolIdError,
  InvalidAgentFrontmatterError,
  InvalidHooksDescriptorError,
  InvalidMcpServerConfigError,
  InvalidToolProfileError,
  McpServerEditedError,
  UnknownAiToolIdError,
  UnprovenMcpServerDigestError,
} from "../../../src/contexts/tools/contract/errors/tools.error.js";
import {
  FlatMergeTargetNotJsonError,
  FlatTargetExistsError,
  FrameworkPlaceholderInPluginError,
  InvalidBuildPathsError,
  JsonSchemaValidationError,
  MarketplaceOutDirNotEmptyError,
  OutDirNotDirectoryError,
} from "../../../src/contexts/translate/contract/translate.error.js";
import { render } from "../../../src/presentation/errors/error-translator.presenter.js";

/** Every error of marketplaces, builds and tool profiles, built with fixed arguments, and the exact words it shows. */
const cases: [() => Error, string][] = [
  [
    () => new ComponentReleaseTagError("cli-v5.9.0"),
    "'cli-v5.9.0' is a component tag, not a framework release: pass a root release tag such as v1.2.3.",
  ],
  [
    () => new InvalidMarketplaceScopeError("team"),
    'Invalid marketplace scope: "team". Expected "project" or "user".',
  ],
  [
    () => new MalformedMarketplaceCatalogError("/p/c.json", "bad", true),
    "Invalid plugin manifest: catalog at \"/p/c.json\" is malformed (bad). Run 'aidd marketplace refresh --force' to re-fetch a clean copy.",
  ],
  [
    () => new MalformedMarketplaceCatalogError("/p/c.json", "bad", false),
    'Invalid plugin manifest: catalog at "/p/c.json" is malformed (bad). Fix or re-create the marketplace catalog file.',
  ],
  [() => new MarketplaceAlreadyRegisteredError("m"), "Marketplace 'm' is already registered."],
  [() => new MarketplaceNotFoundError("m"), "Marketplace 'm' is not registered."],
  [() => new PluginFetchError("boom"), "Failed to fetch plugin: boom"],
  [
    () => new PluginFetchError('Authentication failed for "u".', "ssh-key"),
    'Failed to fetch plugin: Authentication failed for "u". Check your SSH key is registered on the remote host.',
  ],
  [
    () => new PluginFetchError('Authentication failed for "u".', "token"),
    'Failed to fetch plugin: Authentication failed for "u". Set AIDD_TOKEN, run `aidd auth login`, or pass --token <value>. Required scope depends on the host (github: `repo`, gitlab: `read_repository`, bitbucket: `repository:read`).',
  ],
  [
    () => new SharedMarketplaceRemovalError("aidd-framework", "project"),
    "Marketplace 'aidd-framework' is shared by every project on this machine and is not removed with `aidd marketplace remove` — it is removed with the framework itself, by `aidd clean`, once machine scope lands there.",
  ],
  [
    () => new SharedMarketplaceRemovalError("aidd-framework", "user"),
    "Marketplace 'aidd-framework' is shared by every project on this machine and is removed by `aidd clean --scope user`, not marketplace remove.",
  ],
  [
    () => new PluginNotInMarketplaceError("p"),
    "Plugin 'p' was not found in any registered marketplace.",
  ],
  [
    () => new UnreadableMarketplaceRegistryError("/p/r.json", "bad"),
    "Cannot read the marketplace registry at /p/r.json: bad. Repair the file, or delete it to start from an empty registry.",
  ],
  [
    () => new InvalidReleaseVersionError("1.2.0"),
    '"1.2.0" is not a release version. Use vMAJOR.MINOR.PATCH, for example v1.2.0.',
  ],
  [
    () => new HostedCatalogNameError("other"),
    'A hosted catalog must be named "aidd-framework", this one is named "other". Fix the catalog name in the build; nothing was published.',
  ],
  [
    () => new HostedCatalogNameError(undefined),
    'A hosted catalog must be named "aidd-framework", this one has no name. Fix the catalog name in the build; nothing was published.',
  ],
  [
    () => new PluginVersionMissingError("aidd-dev"),
    "Plugin 'aidd-dev' has no version in its manifest, so its release cannot be checked. Add one and build again; nothing was published.",
  ],
  [
    () => new CatalogTagConflictError("claude-v1.0.0"),
    "Tag 'claude-v1.0.0' already holds different content. A version tag is never moved: publish a new version instead.",
  ],
  [
    () => new CatalogTagMissingError("claude-v1.0.0"),
    "Tag 'claude-v1.0.0' does not exist, so there is nothing to serve. Tag the release first.",
  ],
  [
    () => new UntaggedStableTipError("claude"),
    "The stable branch 'claude' ends on a commit that carries no single release tag. Nothing was published: repair that branch by hand.",
  ],
  [
    () => new CatalogRefRaceError("refs/heads/claude"),
    "Another run changed 'refs/heads/claude' while this one was publishing. Nothing was overwritten: run the release again.",
  ],
  [
    () => new ReleaseBuiltOnOlderHistoryError("claude-v1.2.0", "claude"),
    "Tag 'claude-v1.2.0' was built on a history that the stable branch 'claude' no longer ends on, and retrying cannot change that. Nothing was moved: publish a new version instead.",
  ],
  [() => new CatalogRemoteError("push refused"), "The catalog remote failed: push refused"],
  [
    () => new FlatMergeTargetNotJsonError("a.json", "bad"),
    "a.json is not valid JSON (bad); left untouched.",
  ],
  [
    () => new FlatTargetExistsError("/o/x", "p"),
    "Flat build conflict: '/o/x' already exists (plugin 'p'). Re-run with --force to overwrite.",
  ],
  [
    () => new FrameworkPlaceholderInPluginError("p", "a.md"),
    "Framework placeholder '@{{TOOLS}}/' is not allowed inside plugin 'p' (file: a.md).",
  ],
  [
    () => new InvalidBuildPathsError("src", "out"),
    "Refusing to build: --out 'out' and --source 'src' must not contain each other.",
  ],
  [() => new JsonSchemaValidationError(["a", "b"]), "Manifest validation failed: a; b"],
  [
    () => new MarketplaceOutDirNotEmptyError("/o"),
    "Refusing to build: '/o' is not empty. Re-run with --force to overwrite files this build produces, or choose an empty --out directory.",
  ],
  [
    () => new OutDirNotDirectoryError("/o"),
    "Refusing to build: --out '/o' does not exist or is not a directory.",
  ],
  [() => new CapabilityConfigError("cfg invalid"), "cfg invalid"],
  [() => new DuplicateToolIdError("cursor"), "Tool 'cursor' is registered twice."],
  [() => new InvalidAgentFrontmatterError("a", "bad"), "Agent 'a' has invalid frontmatter: bad."],
  [
    () => new InvalidHooksDescriptorError("claude", "unknown-event", "detail"),
    "The hooks descriptor of 'claude' breaks 'unknown-event': detail",
  ],
  [
    () => new InvalidMcpServerConfigError("srv"),
    'MCP server "srv" must have either a "command" or "url" field',
  ],
  [
    () => new McpServerEditedError("srv"),
    "OpenCode MCP server 'srv' was edited after install; removal refused.",
  ],
  [
    () => new UnprovenMcpServerDigestError("srv"),
    "OpenCode MCP server 'srv' has an unproven install digest; removal refused.",
  ],
  [
    () => new InvalidToolProfileError("claude", "no-build-contract", "detail"),
    "The profile of 'claude' breaks 'no-build-contract': detail",
  ],
  [
    () => new DualConfigError("opencode", "opencode.json and opencode.jsonc exist"),
    "Both opencode.json and opencode.jsonc exist. Remove one.",
  ],
  [
    () => new CategoryMismatchError(["x"], "ai", ["claude"]),
    "x is not an AI tool. Valid AI tools: claude",
  ],
  [
    () => new CategoryMismatchError(["x", "y"], "ide", ["vscode"]),
    "x, y are not IDE tools. Valid IDE tools: vscode",
  ],
  [() => new UnknownAiToolIdError("x", ["a"]), "Unknown AI tool: x. Valid AI tools: a"],
];

describe("the words of the errors of marketplaces, builds and tool profiles", () => {
  it.each(cases.map(([build, expected]) => ({ name: build().name, build, expected })))(
    "$name",
    ({ build, expected }) => {
      expect(render(build())).toBe(expected);
    }
  );
});
