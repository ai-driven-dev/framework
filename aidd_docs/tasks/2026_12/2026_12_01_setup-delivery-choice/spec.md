---
status: draft
---

# Setup chooses how the framework is delivered, per tool and per scope

## Target

`aidd setup` installs the framework on each selected tool, at each scope, through the delivery the person chose (the tool's own marketplace or plain files), from a catalog location it derives (the hosted catalog at the release tag, or this machine's build), and moves cleanly from any previous delivery or location to the requested one.

## Hard constraints

- One question per tool and scope, asked only where the tool offers two deliveries at that scope. The offered options are exactly the cells of the matrix below, and the recommended one is preselected.
- The catalog location is never asked. A framework source that is the official repository at a release `vX.Y.Z`, for a tool whose hosted catalog for that release is verified, gives the hosted catalog at tag `<tool>-vX.Y.Z`. Any other source, or `--catalog local`, gives this machine's build.
- Every channel registers the one name `aidd-framework`, so a switch replaces the registration and never adds a second one.
- Registration, removal, installation and update go through the host's own CLI wherever it has a verb for them. Files are written only where the host has no CLI route for that scope.
- A project-scope marketplace committed for the team is always the hosted catalog: a machine's build never lands in a committed file.
- One `aidd-framework` source per host per machine: claude and copilot key a registration by name, machine-wide, whatever the scope. A project scope uses the location the machine already holds for that host, or is refused for that tool naming the other scope and the command that switches it.
- A project-scope install adds the machine's registration only where the host has none (as today), and never changes or removes an existing one; a user-scope install never touches a project's files or committed settings.
- A switch is remove, add, reinstall every plugin the scope had. A switch the host makes costly (claude erases plugin options) is confirmed on a terminal, proceeds with a printed warning under `--yes`, and is refused without a terminal and without `--yes`, before anything changes.
- A registration under `aidd-framework` whose source AIDD does not publish is never removed or replaced.
- Each tool is reported on one line with what actually landed. A requested tool that failed makes the run exit 1, and the other tools still install.
- A refusal of a flag combination happens before any write, names every tool concerned and says what to run instead.

## Non-goals

- Migrating the name `aidd-marketplace`: it only ever existed on the unreleased hosted claude branch.
- Per-tool flag overrides (`--delivery claude=files`): one value per run, applied where the tool offers it.
- Marketplace delivery for cursor (its CLI needs a login), kimi (no shell plugin command), opencode, kilo, antigravity, kiro and vscode.
- Publishing hosted catalogs, the release workflow and the catalog rename: owned by `aidd marketplace publish`.
- A hosted catalog for a source other than the official repository at a release (a fork, a branch, `HEAD`, a local checkout).
- Changing which plugins a scope holds during a switch: the same plugins are reinstalled.

## Done-when

**Matrix.** Each cell is observable in the tool-support surface and in a setup run at that scope. "Hosted only" means `--catalog local` is refused at that cell.

| Tool | User (`--global`) | Project (committed) | Local (this machine) |
| --- | --- | --- | --- |
| claude | Marketplace (recommended): hosted or local build, `--scope user`. Files: `~/.claude/` | Marketplace "shared with the team" (recommended when a verified hosted release exists): hosted only, declared in `.claude/settings.json`. Files: `.claude/` | Marketplace "this machine only" (recommended when no hosted release exists): the machine's one registration (hosted or local build), plugins enabled for this project with `--scope local` |
| codex | Marketplace (recommended): hosted or local build. Files: `~/.codex/` | Files only, no question, no user registration | same as project |
| copilot | Marketplace (recommended): hosted or local build. Files: `~/.copilot/` | Marketplace (recommended when a verified hosted release exists): hosted only, declared in `.github/copilot/settings.json`. Files: `.github/` | not offered |
| cursor | Files: `~/.cursor/plugins/local`, no question | Files in the user folder, as today, no question | same as project |
| kimi | Plugins through its own server, no question | Files in the project, no question | same as project |
| opencode, kilo | Files: `~/.config/opencode`, `~/.config/kilo`, no question | Files in the project, no question | same as project |
| antigravity, kiro | Refused, as today | Files in the project, no question | same as project |
| vscode | Refused, as today | Editor config only | same as project |

**Flows.**

| Flow | Observable outcome |
| --- | --- |
| A, first install, interactive | After the tools question, one delivery question per selected tool and scope that offers two options, the recommended one preselected; a tool with one option prints what it gets and is not asked. The catalog line names the release (`Catalog: hosted, release v5.15.0`) or `this machine's build`. One line per tool: `Installed on <tool> (<delivery>[, <location>]): <plugins>` |
| B, rerun with the same choices | No question. Each tool line ends `(unchanged)`. Plugins behind their catalog are updated through the host's verb. A new release on a hosted catalog moves the registration to the new tag at the cost the host imposes, confirmed as in flow E when costly. Ends `Project is up to date.` when nothing moved |
| C, already registered from the hosted URL | `aidd-framework` registered by hand from the AIDD hosted URL, at any tag, with no AIDD record: same channel requested, it is adopted (`<tool>: hosted aidd-framework found (<tag>), adopting`), recorded as AIDD's, plugins updated, no remove. Other channel requested: flow E. Today's refusal (claude, exit 1) and "host source unproven" warning (codex, copilot) no longer occur for that URL |
| D, project shared with the team | claude and copilot at project scope offer "shared with the team" first when a verified hosted release exists; it lands in the committed settings file named in the matrix and in no machine-local file. With `--source local`, a branch or `HEAD`, project scope offers Files and, for claude, "this machine only" |
| E, switch channel or delivery | Hosted to local build, local build to hosted, marketplace to files, files to marketplace: the old registration or files are gone, the new one holds every plugin the scope had. claude prints how many plugins are reinstalled and that their saved options are erased, then asks `Switch now? (Y/n)` on a terminal; `n` changes nothing and exits 0 with the tool reported `kept <previous delivery>` |
| F, scope change | Each scope's delivery is chosen, shown and recorded on its own. A user-scope run leaves the project's record, files and committed settings as they were; a project run never changes or removes the machine's registration. A project marketplace asking for another location than the one the machine holds for that host is refused (row below) |
| G, host binary missing | Marketplace is shown unavailable with the reason (`<binary> CLI not on PATH`) and Files is preselected. A scripted `--delivery marketplace` for that tool is refused before any write |
| H, partial failure | A tool that failed at runtime (catalog unreachable, host refusal) prints why, what was left, and the exact command to retry; every other tool still installs; exit 1 |
| Codex project install, existing project | A project set up before this change, whose codex plugins came from a machine-wide registration, is switched to files on the next setup: files written, this project's claim on the machine registration dropped, the registration itself left in place and a warning naming `aidd clean --global` as its removal |

**Refusals and failures.** Each exits 1. Pre-run refusals write nothing.

| Trigger | Text (placeholders in angle brackets) |
| --- | --- |
| `--delivery` value unknown | `--delivery takes marketplace or files.` |
| `--catalog` value unknown | `--catalog takes hosted or local.` |
| `--catalog` with `--delivery files` | `--catalog chooses where a marketplace comes from and has no effect with --delivery files. Drop one of them.` |
| `--catalog hosted` with `--source local` | `--catalog hosted needs a framework release, and --source local builds from <path>. Use --catalog local, or --source remote --release vX.Y.Z.` |
| `--catalog hosted`, no verified hosted catalog for a tool | `<tool>: no verified hosted catalog for <release> (tag <tool>-<release> on the <tool> branch of <hosted URL>). Use --catalog local, or pick a release that has one.` |
| `--delivery marketplace`, binary missing | `<tool>: marketplace delivery needs the <binary> CLI on PATH. Install it, or pass --delivery files.` |
| `--delivery marketplace --catalog local` at a hosted-only cell | `<tool>: a project marketplace is committed for the team, so it must be the hosted catalog. Use --catalog hosted, or --delivery files.` |
| Costly switch, no terminal, no `--yes` | `<tool>: switching aidd-framework from <old> to <new> reinstalls <n> plugins, and <tool> erases their saved options. Re-run with --yes to switch, or with <flag keeping the old channel> to keep it.` |
| Project marketplace asking for another location than the machine's registration on that host | `<tool>: this machine follows aidd-framework from <location> (set by <scope>). A project marketplace uses the same one. Run aidd setup --global --ide <tool> --catalog <wanted> to switch the machine, or choose files for this project.` |
| `aidd-framework` registered from a source AIDD does not publish | `<tool>: aidd-framework is registered from <source>, which AIDD does not publish; left untouched. Remove it with <host remove command>, then re-run setup.` |
| Hosted catalog unreachable (flow H) | `<tool>: hosted catalog unreachable (<reason>). Nothing installed. Retry: aidd setup <scope flag> --ide <tool>` |
| `--delivery marketplace` where the cell offers files only | not refused: the tool line reads `<tool>: files (<reason>)`, for example `codex: files (codex has no project marketplace)` |

## Open Questions

- TBD: How does setup tell a verified hosted tag from one left "tagged, not verified"? Proposed: the tag is verified while it sits on the tip of the tool's stable branch; an older release falls back to this machine's build.
- TBD: Which release is the first whose hosted catalogs are named `aidd-framework`? Older claude tags carry `aidd-marketplace` and must never be registered.
- TBD: Who writes claude's committed `.claude/settings.json` for "shared with the team": claude's own `--scope project`, re-recorded by AIDD afterwards, or AIDD declaratively as for copilot?
- TBD: Does a project-scope declaration of `aidd-framework` (claude `--scope project`, copilot's committed settings) at one tag coexist with the user registration at another tag, or does the last writer repoint the machine? The answer sets the cross-scope refusal above.
- TBD: Does claude keep installed plugins and their options when `aidd-framework` is re-added at another tag? The answer sets the cost of flow B on claude.

## Stakeholders

- Decider: framework maintainer
- Owner: framework maintainers
- Consumer: anyone running `aidd setup`, and the teammates of a project set up "shared with the team"

## Context

- Issue #1165, deliverable 2. The per-tool and per-scope proposal, its switch costs, flows A to H and decisions 1 to 6 were approved by the maintainer.
- Hosted catalogs: `https://github.com/ai-driven-dev/marketplaces.git`, branch `<tool>` and tags `<tool>-v<semver>`, published by `aidd marketplace publish` (marketplace distribution task, PRs A, B, C).
