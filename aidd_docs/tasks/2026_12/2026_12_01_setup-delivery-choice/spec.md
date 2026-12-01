---
status: draft
---

# Setup chooses how the framework is delivered, per tool and per scope

## Target

`aidd setup` installs each selected tool at each scope through the delivery the person chose (the host's marketplace or plain files), from a derived catalog location (the hosted catalog following its stable branch, pinned to a release tag, or this machine's build), and moves between any two without the person removing anything by hand.

## Hard constraints

- One question per tool and scope, only where the matrix offers two deliveries; the recommended one preselected.
- The catalog location is never asked. Official repository, hosted catalog available for the tool: the stable branch `<tool>` by default, the tag `<tool>-vX.Y.Z` when `--release vX.Y.Z` is given. Anything else, or `--catalog local`: this machine's build.
- One name, `aidd-framework`, on every channel, and one source per host per machine (claude refuses a project or local add from another source, measured).
- Add, remove, install and update go through the host's own CLI.
- A switch is remove, add, reinstall every plugin the scope had. Plugin options the host stores are read before the remove and passed back on reinstall (claude `plugin install --config key=value`, measured). A switch that still loses something is confirmed on a terminal, proceeds with a warning under `--yes`, and is refused otherwise, before any change.
- A registration under `aidd-framework` from a source AIDD does not publish is never removed.
- A project install never changes or removes the machine's registration; a user install never touches a project.
- One line per tool with what landed; any requested tool failed: exit 1, the others still install.
- A refused flag combination writes nothing and names every tool concerned.

## Non-goals

- A marketplace committed for the team: a teammate's fresh clone gets nothing headless on claude or copilot (measured), and plugin options land in user settings anyway.
- Migrating `aidd-marketplace` (unreleased hosted claude branch only).
- Per-tool flag values (`--delivery claude=files`).
- Marketplace delivery for cursor, kimi, opencode, kilo, antigravity, kiro, vscode.
- Publishing hosted catalogs (`aidd marketplace publish`).
- Hosted catalogs for a fork, a branch, `HEAD` or a local checkout.

## Done-when

**Matrix.**

| Tool | User (`--global`) | Project |
| --- | --- | --- |
| claude | Marketplace (recommended), any location, `--scope user`. Files: `~/.claude/` | Marketplace "this machine only" (recommended): the machine's registration, plugins enabled with `--scope local`. Files: `.claude/` |
| codex | Marketplace (recommended), any location. Files: `~/.codex/` | Files only, no question, no user registration |
| copilot | Marketplace (recommended), any location. Files: `~/.copilot/` | Files only (`.github/`), no question |
| cursor, kimi, opencode, kilo | today's single delivery, no question | today's single delivery, no question |
| antigravity, kiro, vscode | refused, as today | today's single delivery, no question |

**Flows.**

| Flow | Observable outcome |
| --- | --- |
| A, first install | One delivery question per tool and scope with two options; others print what they get. A catalog line: `hosted, following <tool>`, `hosted, pinned <release>` or `this machine's build`. One line per tool |
| B, rerun, same choices | No question. Following: `marketplace update` then a per-plugin update; options kept; line `updated <plugin> a → b`. Pinned at the same tag, or local build: `(unchanged)` |
| B', pinned to another release | remove, add at the new tag, reinstall with each plugin's options; line `moved to <release>` |
| C, hand-made registration of our URL | adopted, no remove; then as B, or as E when another channel is asked. Today's claude refusal and codex/copilot "unproven" warning no longer occur |
| E, switch | following ↔ pinned ↔ local build ↔ files: old registration or files gone, new one holds every plugin, options restored where the host keeps them. Confirmation only where something is still lost |
| F, scope change | each scope chosen and recorded on its own; a project marketplace asking for another location than the machine holds is refused (row below) |
| G, binary missing | marketplace shown unavailable with the reason, files preselected; scripted `--delivery marketplace` refused |
| H, partial failure | failed tool: why, what is left, the retry command; others installed; exit 1 |
| Codex project, existing | switched to files; this project's claim dropped; machine registration kept; warning that codex lists each skill twice until `aidd clean --global` (measured with `codex debug prompt-input`) |

**Refusals.** Exit 1.

| Trigger | Text |
| --- | --- |
| `--delivery` unknown | `--delivery takes marketplace or files.` |
| `--catalog` unknown | `--catalog takes hosted or local.` |
| `--catalog` with `--delivery files` | `--catalog chooses where a marketplace comes from; drop it, or drop --delivery files.` |
| `--catalog hosted` with `--source local` | `--catalog hosted needs the official framework repository; use --catalog local.` |
| `--catalog hosted`, none for a tool | `<tool>: no hosted catalog for <release or "the stable branch">. Use --catalog local.` |
| `--delivery marketplace`, binary missing | `<tool>: marketplace delivery needs the <binary> CLI on PATH. Install it, or pass --delivery files.` |
| Project marketplace, another location than the machine's | `<tool>: this machine follows aidd-framework from <location>. Run aidd setup --global --ide <tool> <flag> to switch it, or choose files for this project.` |
| Lossy switch, no terminal, no `--yes` | `<tool>: switching aidd-framework from <old> to <new> loses <what>. Re-run with --yes, or keep <old> with <flag>.` |
| Foreign source under our name | `<tool>: aidd-framework is registered from <source>, which AIDD does not publish; left untouched. Remove it with <host command>, then re-run setup.` |
| Hosted catalog unreachable | `<tool>: hosted catalog unreachable (<reason>). Nothing installed. Retry: aidd setup <scope flag> --ide <tool>` |

## Open Questions

- TBD: Which release is the first whose hosted catalogs are named `aidd-framework`, so older branches and tags are never registered?
- TBD: Is a pinned tag left "tagged, not verified" by publication accepted, or refused?

## Stakeholders

- Decider: framework maintainer
- Owner: framework maintainers
- Consumer: anyone running `aidd setup`

## Context

- Issue #1165, deliverable 2; the approved per-tool and per-scope proposal, revised by the maintainer after measurement.
- Hosted catalogs: `https://github.com/ai-driven-dev/marketplaces.git`, branch `<tool>`, tags `<tool>-v<semver>`.
