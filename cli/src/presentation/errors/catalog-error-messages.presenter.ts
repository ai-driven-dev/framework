import type { CredentialAdvice } from "../../contexts/distribution/contract/distribution.error.js";
import { FRAMEWORK_MARKETPLACE_NAME } from "../../contexts/distribution/contract/marketplace.js";
import type { CatalogOwners, MessagesOf } from "./error-messages.types.js";

const CREDENTIAL_ADVICE: Record<CredentialAdvice, string> = {
  "ssh-key": "Check your SSH key is registered on the remote host.",
  token:
    "Set AIDD_TOKEN, run `aidd auth login`, or pass --token <value>. Required scope depends on the host (github: `repo`, gitlab: `read_repository`, bitbucket: `repository:read`).",
};

const SHARED_MARKETPLACE_REMOVAL = {
  project:
    "is shared by every project on this machine and is not removed with `aidd marketplace remove` — it is removed with the framework itself, by `aidd clean`, once machine scope lands there.",
  user: "is shared by every project on this machine and is removed by `aidd clean --scope user`, not marketplace remove.",
} as const;

/** The words of the errors of marketplaces, builds and tool profiles. */
export const CATALOG: MessagesOf<CatalogOwners> = {
  "component-release-tag": (error) =>
    `'${error.ref}' is a component tag, not a framework release: pass a root release tag such as v1.2.3.`,
  "invalid-marketplace-scope": (error) =>
    `Invalid marketplace scope: "${error.scope}". Expected "project" or "user".`,
  "malformed-marketplace-catalog": (error) =>
    `Invalid plugin manifest: catalog at "${error.path}" is malformed (${error.detail}). ${
      error.cached
        ? "Run 'aidd marketplace refresh --force' to re-fetch a clean copy."
        : "Fix or re-create the marketplace catalog file."
    }`,
  "marketplace-already-registered": (error) =>
    `Marketplace '${error.marketplace}' is already registered.`,
  "marketplace-not-found": (error) => `Marketplace '${error.marketplace}' is not registered.`,
  "plugin-fetch": (error) =>
    `Failed to fetch plugin: ${error.detail}${error.advice ? ` ${CREDENTIAL_ADVICE[error.advice]}` : ""}`,
  "shared-marketplace-removal": (error) =>
    `Marketplace '${error.marketplace}' ${SHARED_MARKETPLACE_REMOVAL[error.scope]}`,
  "plugin-not-in-marketplace": (error) =>
    `Plugin '${error.plugin}' was not found in any registered marketplace.`,
  "unreadable-marketplace-registry": (error) =>
    `Cannot read the marketplace registry at ${error.path}: ${error.reason}. Repair the file, or ` +
    `delete it to start from an empty registry.`,
  "invalid-release-version": (error) =>
    `"${error.version}" is not a release version. Use vMAJOR.MINOR.PATCH, for example v1.2.0.`,
  "hosted-catalog-name": (error) =>
    `A hosted catalog must be named "${FRAMEWORK_MARKETPLACE_NAME}", this one ${
      error.found === undefined ? "has no name" : `is named "${error.found}"`
    }. Fix the catalog name in the build; nothing was published.`,
  "plugin-version-missing": (error) =>
    `Plugin '${error.plugin}' has no version in its manifest, so its release cannot be checked. Add one and build again; nothing was published.`,
  "catalog-tag-conflict": (error) =>
    `Tag '${error.tag}' already holds different content. A version tag is never moved: publish a new version instead.`,
  "catalog-tag-missing": (error) =>
    `Tag '${error.tag}' does not exist, so there is nothing to serve. Tag the release first.`,
  "untagged-stable-tip": (error) =>
    `The stable branch '${error.branch}' ends on a commit that carries no single release tag. Nothing was published: repair that branch by hand.`,
  "catalog-ref-race": (error) =>
    `Another run changed '${error.ref}' while this one was publishing. Nothing was overwritten: run the release again.`,
  "release-built-on-older-history": (error) =>
    `Tag '${error.tag}' was built on a history that the stable branch '${error.branch}' no longer ends on, and retrying cannot change that. Nothing was moved: publish a new version instead.`,
  "catalog-remote": (error) => `The catalog remote failed: ${error.detail}`,
  "flat-merge-target-not-json": (error) =>
    `${error.shownPath} is not valid JSON (${error.parseMessage}); left untouched.`,
  "flat-target-exists": (error) =>
    `Flat build conflict: '${error.targetPath}' already exists (plugin '${error.pluginName}'). ` +
    "Re-run with --force to overwrite.",
  "framework-placeholder-in-plugin": (error) =>
    `Framework placeholder '@{{TOOLS}}/' is not allowed inside plugin '${error.pluginName}' (file: ${error.relativePath}).`,
  "invalid-build-paths": (error) =>
    `Refusing to build: --out '${error.outDir}' and --source '${error.sourceDir}' must not contain each other.`,
  "json-schema-validation": (error) => `Manifest validation failed: ${error.errors.join("; ")}`,
  "marketplace-out-dir-not-empty": (error) =>
    `Refusing to build: '${error.outDir}' is not empty. ` +
    "Re-run with --force to overwrite files this build produces, or choose an empty --out directory.",
  "out-dir-not-directory": (error) =>
    `Refusing to build: --out '${error.outDir}' does not exist or is not a directory.`,
  "capability-config": (error) => error.detail,
  "duplicate-tool-id": (error) => `Tool '${error.toolId}' is registered twice.`,
  "invalid-agent-frontmatter": (error) =>
    `Agent '${error.agentName}' has invalid frontmatter: ${error.detail}.`,
  "invalid-hooks-descriptor": (error) =>
    `The hooks descriptor of '${error.toolId}' breaks '${error.invariant}': ${error.detail}`,
  "invalid-mcp-server-config": (error) =>
    `MCP server "${error.serverName}" must have either a "command" or "url" field`,
  "mcp-server-edited": (error) =>
    `OpenCode MCP server '${error.serverName}' was edited after install; removal refused.`,
  "toml-parse": (error) =>
    `Cannot parse the existing TOML config: ${error.reason}; left untouched.`,
  "unproven-mcp-server-digest": (error) =>
    `OpenCode MCP server '${error.serverName}' has an unproven install digest; removal refused.`,
  "invalid-tool-profile": (error) =>
    `The profile of '${error.toolId}' breaks '${error.invariant}': ${error.detail}`,
  "category-mismatch": (error) => {
    const label = error.category === "ai" ? "AI" : "IDE";
    const verb = error.wrong.length === 1 ? `is not an ${label} tool` : `are not ${label} tools`;
    return `${error.wrong.join(", ")} ${verb}. Valid ${label} tools: ${error.validToolIds.join(", ")}`;
  },
  "dual-config": (error) => `Both ${error.detail}. Remove one.`,
  "unknown-ai-tool-id": (error) =>
    `Unknown AI tool: ${error.tool}. Valid AI tools: ${error.validIds.join(", ")}`,
};
