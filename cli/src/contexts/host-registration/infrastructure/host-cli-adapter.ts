import type { Scope } from "../../../shared/domain/scope.js";
import type { HostRefusal } from "../domain/native-refusal.js";
import { isRefOnHost } from "../domain/record/host-ref.js";
import {
  type GitCatalogSource,
  gitCatalogAddArguments,
} from "../domain/verify/git-catalog-source.js";
import type { HostActions } from "../ports/host-actions.js";
import type { HostCliShape } from "../ports/host-cli-shape.js";
import {
  type HostProcess,
  type HostRunContext,
  hostHome,
  hostSucceeds,
  isHostAvailable,
  runHost,
  spawnHost,
} from "./host-process.js";
import { type ListedPlugin, PLUGIN_LIST_PARSERS } from "./plugin-list-parsers.js";

/**
 * Drives a host's own plugin CLI. Everything that differs between hosts comes from the shape its
 * declaration gives, so supporting one more is a declaration and no other subclass, and no host
 * name is written here. A host that enables plugins through a file this CLI writes declares no
 * verbs; it still registers its marketplaces here, because that it does better.
 */
export class HostCliAdapter implements HostActions {
  private readonly host: HostProcess;

  constructor(
    private readonly binary: string,
    private readonly shape: HostCliShape,
    context?: HostRunContext
  ) {
    this.host = { binary, context };
  }

  isAvailable(): boolean {
    return isHostAvailable(this.host);
  }

  private run(args: readonly string[], label: string, cwd?: string): HostRefusal {
    return runHost(this.host, { args, cwd }, label);
  }

  addMarketplace(source: string, scope: Scope): HostRefusal {
    return this.run(
      ["plugin", "marketplace", "add", source, ...this.scopeArgsFor(scope)],
      `marketplace add ${source}`
    );
  }

  /** Adds a Git catalog pinned at its ref, the way the tool declares it reads one. */
  addGitMarketplace(source: GitCatalogSource, scope: Scope): HostRefusal {
    const git = this.shape.unattendedGitCatalog;
    if (git === undefined)
      throw new Error(`${this.binary} does not declare an unattended Git catalog.`);
    return this.run(
      [
        "plugin",
        "marketplace",
        "add",
        ...gitCatalogAddArguments(source, git.ref),
        ...this.scopeArgsFor(scope),
      ],
      `marketplace add ${source.url}`
    );
  }

  removeMarketplace(name: string, scope: Scope, options?: { force?: boolean }): HostRefusal {
    const force = options?.force === true ? this.forceRemoveArgs() : [];
    const userArgs = scope === "user" ? this.userRemoveArgs() : undefined;
    // Removing from every scope also uninstalls what a project installed from this marketplace,
    // with its saved options: only a marketplace no project uses goes that far.
    const everywhere = userArgs !== undefined && !this.usedAtAnotherScope(name);
    return this.run(
      [
        "plugin",
        "marketplace",
        "remove",
        name,
        ...(everywhere ? userArgs : this.scopeArgsFor(scope)),
        ...force,
      ],
      `marketplace remove ${name}`,
      everywhere ? hostHome(this.host) : undefined
    );
  }

  /** Whether a plugin of this marketplace is installed at a scope other than the user's, in any
   * project. A list it cannot read counts as yes, since that keeps the narrower removal. */
  private usedAtAnotherScope(name: string): boolean {
    const listed = this.listedPlugins();
    if (listed === undefined) return true;
    return listed.some((plugin) => isRefOnHost(plugin.ref, name) && plugin.scope !== "user");
  }

  refsInstalledFrom(name: string): readonly string[] | undefined {
    return this.enabledFrom(name)?.map((plugin) => plugin.ref);
  }

  /** The version of each enabled plugin of this marketplace the host states one for. */
  installedVersionsFrom(name: string): ReadonlyMap<string, string> | undefined {
    const enabled = this.enabledFrom(name);
    if (enabled === undefined) return undefined;
    return new Map(
      enabled.flatMap((plugin) =>
        plugin.version === undefined ? [] : [[plugin.ref, plugin.version]]
      )
    );
  }

  private enabledFrom(name: string): readonly ListedPlugin[] | undefined {
    return this.listedPlugins()?.filter(
      (plugin) => plugin.enabled && isRefOnHost(plugin.ref, name)
    );
  }

  /** Every plugin the host lists from the home directory; `undefined` when it cannot be read. */
  private listedPlugins(): readonly ListedPlugin[] | undefined {
    const layout = this.shape.pluginListLayout;
    if (layout === undefined) return undefined;
    const result = spawnHost(this.host, {
      args: ["plugin", "list", "--json"],
      stdio: ["ignore", "pipe", "ignore"],
      cwd: hostHome(this.host),
    });
    if (result.error !== undefined || result.status !== 0) return undefined;
    // biome-ignore lint/plugin: a list that does not parse answers nothing, like one that could not be read
    try {
      return PLUGIN_LIST_PARSERS[layout](result.stdout);
    } catch {
      return undefined;
    }
  }

  /** A tool that cannot tell a dead registration from a live one answers `"unknown"`, which
   * keeps callers from taking over a name that may belong to a live project. */
  registrationState(name: string): "live" | "dead" | "unknown" {
    const verb = this.shape.sourceCheckVerb;
    if (verb === undefined) return "unknown";
    return hostSucceeds(this.host, ["plugin", "marketplace", verb, name]) ? "live" : "dead";
  }

  upgradeMarketplaces(name: string): HostRefusal {
    const verb = this.shape.upgradeVerb;
    if (verb === undefined) return undefined;
    if (name.length === 0) throw new Error("A named marketplace is required for native refresh.");
    return this.run(["plugin", "marketplace", verb, name], `marketplace ${verb} ${name}`);
  }

  enablePlugin(pluginRef: string, scope: Scope = "project"): HostRefusal {
    return this.runPluginVerb(this.shape.enableVerb, pluginRef, scope);
  }

  updatePlugin(pluginRef: string): HostRefusal {
    const verb = this.shape.updateVerb;
    if (verb === undefined)
      throw new Error(`${this.binary} does not support targeted native plugin update.`);
    return this.run(["plugin", verb, pluginRef], `plugin ${verb} ${pluginRef}`);
  }

  /** Undoes what `enablePlugin` did. `scope` must match what `enablePlugin` was called with: a
   * tool that installed at one scope and uninstalls at its default would silently miss the
   * entry it wrote. */
  uninstallPlugin(pluginRef: string, scope: Scope = "project"): HostRefusal {
    return this.runPluginVerb(this.shape.disableVerb, pluginRef, scope);
  }

  /** A plugin command at `scope`; nothing when the host names no `verb` for it. */
  private runPluginVerb(verb: string | undefined, pluginRef: string, scope: Scope): HostRefusal {
    if (verb === undefined) return undefined;
    return this.run(
      ["plugin", verb, pluginRef, ...(this.shape.pluginArgs ?? []), ...this.scopeArgsFor(scope)],
      `plugin ${verb} ${pluginRef}`
    );
  }

  private scopeArgsFor(scope: Scope): readonly string[] {
    return this.shape.scopeArgs?.[scope] ?? [];
  }

  private forceRemoveArgs(): readonly string[] {
    return this.shape.forceRemoveArgs ?? [];
  }

  private userRemoveArgs(): readonly string[] | undefined {
    return this.shape.userRemoveArgs;
  }
}
