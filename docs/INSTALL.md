# Install

## Requirements

- [Node](https://nodejs.org) 22.12 or later (`node --version`) for the AIDD CLI and JavaScript hooks.
- An AI coding tool: Claude Code, Cursor, GitHub Copilot, Codex, OpenCode, Kilo Code, Antigravity CLI, Kiro or Kimi Code CLI.

## Pick a method

| Method | Pick it when |
| --- | --- |
| [CLI](#cli) | You want one command that does everything. It works with every tool. |
| [Marketplace](#marketplace) | You want your tool's plugin manager to install and update the plugins. |
| [Flat files](#flat-files) | You want plain files in your project, to commit them or because your tool has no plugin manager. |

Not every tool supports every method: see the [compatibility table](COMPATIBILITY.md).

## CLI

### Install

```sh
npx @ai-driven-dev/cli@latest setup
```

It asks for your tool and your plugins, then installs them in your project.

*Example for Claude Code, without the questions:*

```sh
npx @ai-driven-dev/cli@latest setup --ide claude --plugins recommended --yes
```

### For every project

```sh
npx @ai-driven-dev/cli@latest setup --global --ide claude,codex,opencode --plugins all --yes
```

It installs the plugins once for the whole machine and writes nothing in your project. It takes any of `claude`, `codex`, `copilot`, `cursor`, `kilo`, `kimi` and `opencode`: [what each one gets](../cli/README.md#scope).

### Check

```sh
npx @ai-driven-dev/cli@latest doctor
```

It lists what is installed and what needs fixing.

> Every command: [CLI reference](../cli/README.md).

## Marketplace

Choose your tool. [Claude Code](#claude-code) · [GitHub Copilot](#github-copilot) · [Codex](#codex) · [Cursor](#cursor) · [Antigravity CLI](#antigravity-cli)

The commands below follow the latest version available for each tool in the [AIDD distribution repository](https://github.com/ai-driven-dev/marketplaces). Each tool also has [release ZIPs](https://github.com/ai-driven-dev/framework/releases). The catalog is named `aidd-framework` for every tool, so a plugin is `<plugin>@aidd-framework` on each host.

Each tool has a branch named after it (`claude`, `copilot`, `codex`) that serves the latest release, and a tag per release (`claude-v<version>`). A tag is published first and installed with the tool's own client before the branch moves, but a tag can exist without having been verified: the branch is the verified channel, and a version you pin is yours to check.

Claude Code and Codex also have a catalog whose agents carry their tier's model, on the branches `claude-models` and `codex-models` with tags `<tool>-models-v<version>`: `aidd setup --provider anthropic --ide claude` or `--provider openai --ide codex` registers it at the release it installs.

A host holds one catalog named `aidd-framework`: this hosted one, or the local build that `aidd setup` registers, never both. Measured on the three hosts: each refuses a catalog under that name from another source (exit 1). `aidd setup` on a host that already holds the hosted catalog fails on Claude Code, and warns and leaves it on Codex and Copilot. To switch, remove the registration, add the other one, then install the plugins again; `aidd setup` does this itself between its local build and the catalog with models, and on Claude Code it asks first, or needs `--yes` when scripted. Claude Code's removal uninstalls the plugins and deletes their options, secrets and data; Copilot's uninstalls them and needs `--force` while plugins are installed; Codex keeps the plugin at its cached version.

### Claude Code

Register the AIDD catalog and install the first plugin from your terminal:

```sh
claude plugin marketplace add 'https://github.com/ai-driven-dev/marketplaces.git#claude'
claude plugin install aidd-context@aidd-framework
```

Open Claude Code in your project and run `/aidd-context:00-onboard`. Add the other recommended plugins as needed:

```text
/plugin install aidd-refine@aidd-framework
/plugin install aidd-dev@aidd-framework
/plugin install aidd-vcs@aidd-framework
/plugin install aidd-pm@aidd-framework
/plugin install aidd-orchestrator@aidd-framework
```

For a pinned install, replace `claude` with `claude-v<version>`.

<details>
<summary>Migrate an existing Claude Code installation</summary>

If you already use `ai-driven-dev/framework`, that catalog keeps serving the repository. Before switching, use `claude plugin list --json` to record plugin names and scopes. In your user, project, and project-local settings, check for old IDs in `enabledPlugins` and `pluginConfigs` and for an old marketplace declaration in `extraKnownMarketplaces`.

1. The hosted catalog and the local `aidd-framework` catalog cannot coexist: remove the old one with `claude plugin marketplace remove aidd-framework`, which uninstalls its plugins and can delete their saved settings and data.
2. Add the hosted catalog and install each plugin using `claude plugin install <plugin>@aidd-framework --scope <scope>` for each scope where it was installed.
3. Restore enablement and settings, and re-enter secrets in Claude Code. [Claude Code marketplace management](https://code.claude.com/docs/en/plugins/host-marketplace) · [Settings scopes](https://code.claude.com/docs/en/settings)

Registered `aidd-marketplace` from the previous hosted branch? Claude Code keeps that name, and `claude plugin marketplace update aidd-marketplace` then `claude plugin update <plugin>@aidd-marketplace` still move the plugins to the new version. To use the new name, remove it with `claude plugin marketplace remove aidd-marketplace`, which uninstalls its plugins, then follow the steps above.

</details>

For a local install, extract `aidd-framework-claude-marketplace-<version>.zip` and add the extracted directory. Its plugin IDs use `@aidd-framework`.

### GitHub Copilot

With GitHub Copilot CLI:

```sh
copilot plugin marketplace add https://github.com/ai-driven-dev/marketplaces.git#copilot
copilot plugin install aidd-context@aidd-framework
```

To pin a version, use `#copilot-v<version>`. For a local catalog, extract `aidd-framework-copilot-marketplace-<version>.zip` and pass its directory to `copilot plugin marketplace add`. Its plugin IDs use `@aidd-framework`.

### Codex

**For AIDD subagents**, use the [Codex flat-file ZIP](#flat-files) for the current project, or install for all your projects with the CLI:

```sh
npx @ai-driven-dev/cli@latest setup --global --ide codex --plugins recommended --agents-only --yes
```

Codex loads subagents from its user or project agent directory. Installing from the catalog alone leaves the included agent TOMLs inactive.

**For native plugins** (skills, hooks, and MCP), use the Codex CLI:

```sh
codex plugin marketplace add https://github.com/ai-driven-dev/marketplaces.git --ref codex
codex plugin add aidd-context@aidd-framework
```

To pin a version, use `--ref codex-v<version>`. For a local catalog, extract `aidd-framework-codex-marketplace-<version>.zip` and pass its directory to `codex plugin marketplace add`. Its plugin IDs use `@aidd-framework`.

### Cursor

AIDD hosts no Cursor catalog: `cursor-agent` requires a sign-in (a clean profile answers `Authentication required`), and it has no command to install a plugin, which Cursor installs from its UI. [Cursor plugins](https://cursor.com/docs/plugins)

For a local installation where local plugins are enabled:

1. Download `aidd-framework-cursor-marketplace-<version>.zip` from the [latest release](https://github.com/ai-driven-dev/framework/releases/latest).
2. Unzip it.
3. Copy the plugins:

```sh
cp -r aidd-framework-cursor-marketplace-<version>/plugins/aidd-* ~/.cursor/plugins/local/
```

4. In Cursor, run **Developer: Reload Window**.

### Antigravity CLI

AIDD hosts no Antigravity catalog: the docs describe no third-party marketplace and no ref or tag pinning, and a plugin repository carries its `plugin.json` at the repository root, so the multi-plugin branch layout is not installable. [Marketplace](https://antigravity.google/docs/marketplace/), [build plugins](https://antigravity.google/docs/build-plugins/)

1. Download `aidd-framework-antigravity-marketplace-<version>.zip` from the [latest release](https://github.com/ai-driven-dev/framework/releases/latest).
2. Unzip it.
3. From your project's root, copy the plugins:

```sh
mkdir -p .agents/plugins
cp -r aidd-framework-antigravity-marketplace-<version>/plugins/aidd-* .agents/plugins/
```

Alternative: install the plugins in Claude Code for every project (user scope), then run `agy plugin import claude`. It stages skills, agents and hooks into `~/.gemini/config/plugins/`. It skips plugins installed for a single project and plugins disabled in Claude Code. Check with `agy plugin list`. [agy plugin help](https://antigravity.google/docs/marketplace?tab=cli)

### Kimi Code CLI

1. Download `aidd-framework-kimi-marketplace-<version>.zip` from the [latest release](https://github.com/ai-driven-dev/framework/releases/latest). It holds plugin directories, not a catalog.
2. Unzip it. The plugins are the `plugins/aidd-*` directories.
3. Installing them by hand in Kimi's web UI is unverified. `aidd setup --global --ide kimi` installs the plugins through the server Kimi starts.

OpenCode and Kilo Code have no marketplace: use flat files. `opencode plugin github:<owner>/<repo>` installs only a code package with a `package.json`; AIDD's markdown plugins have none. Kiro also uses flat files. The Antigravity CLI installs each plugin as a directory under `.agents/plugins/`.

## Flat files

Generate the files with the CLI:

```sh
git clone https://github.com/ai-driven-dev/framework.git
npx @ai-driven-dev/cli@latest translate ./framework --to <tool> --as flat --out .
```

Replace `<tool>` with your tool: `claude`, `cursor`, `copilot`, `codex`, `opencode`, `kilo`, `antigravity`, `kiro` or `kimi`.

<details>
<summary>Without Node</summary>

Download `aidd-framework-<tool>-flat-<version>.zip` from the [latest release](https://github.com/ai-driven-dev/framework/releases/latest). In your project root, run:

```sh
unzip aidd-framework-<tool>-flat-<version>.zip
```

If a configuration file already exists, merge its contents into the extracted copy. Then copy the files, including hidden files:

```sh
cp -R aidd-framework-<tool>-flat-<version>/. .
```

</details>

## Update

| Installed with | Run |
| --- | --- |
| CLI | `npx @ai-driven-dev/cli@latest plugin update` |
| CLI, every project, to the newest release | `npx @ai-driven-dev/cli@latest setup --global --source remote --ide <tools> --plugins <plugins> --yes` |
| CLI, every project, same release | `npx @ai-driven-dev/cli@latest sync --global` |
| Claude Code marketplace | `claude plugin marketplace update aidd-framework`, then `claude plugin update <plugin>@aidd-framework` |
| Flat files | The same `translate` command, with `--force` |

For another tool's marketplace, use that tool's plugin manager.

## Remove

| Installed with | Run |
| --- | --- |
| CLI, one plugin | `npx @ai-driven-dev/cli@latest plugin remove <plugin>` |
| CLI, everything | `npx @ai-driven-dev/cli@latest clean` previews. Add `--force` to delete |
| CLI, every project | `npx @ai-driven-dev/cli@latest clean --global --force` |
| Claude Code marketplace | `claude plugin uninstall <plugin>` |
| Flat files | Delete the files you copied |

Codex, Antigravity (flat files) and Kimi share `.agents/skills/`. When removing any of them, keep skills still used by another.

## Problems

See [Support](../.github/SUPPORT.md).
