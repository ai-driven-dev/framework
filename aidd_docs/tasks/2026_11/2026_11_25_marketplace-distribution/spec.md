---
status: draft
---

# Publish each tool's marketplace with every release

## Target

Each release publishes, with no manual step, the marketplace of every tool whose own command line can add a catalog from a Git URL at a ref, and proves the install with that tool before it is served as the stable version.

## Hard constraints

- `aidd marketplace publish` is the only publication route: the release and its rehearsal call it, and hold no publication rule themselves.
- A tool's catalog is built from the same release sources and the same build as `aidd translate`, with no agent model pinned. A "with models" variant is an addition beside it: [model variants spec](../../2026_12/2026_12_06_marketplace-model-variants/spec.md).
- Every hosted catalog is named `aidd-framework`, the name the CLI registers locally: one plugin id per host, whatever the channel.
- Per tool, an immutable version tag is published first. The stable branch moves only after the tool's own binary installed every plugin from that tag at the expected version.
- An existing version tag is never moved. An older or equal release never moves a stable branch. A stable branch whose tip carries no release tag is refused.
- One tool's failure never stops another tool's publication, and is named per tool in the run's output and exit status.
- The verification runs the host in a profile of its own: it reads and writes none of the machine's host state.
- A tool qualifies by its own declared capability to add a Git catalog unattended, never by a hand-kept list.

## Non-goals

- Submission to vendor-curated directories.
- Choosing marketplace or files per tool and scope during setup, catalog location, and migration of existing local registrations: the next deliverable.
- Hosting a catalog for a tool whose binary cannot add a Git catalog unattended (Cursor, Kimi, Antigravity, OpenCode, Kilo Code, Kiro).

## Done-when

- After a release, each qualifying tool serves the release on its version tag and its stable branch, and a clean profile of that tool installs every plugin at the released version from either.
- A tool whose verification fails keeps serving its previous release on its stable branch, its version tag is reported as tagged and not verified, the other tools still advance, and the run exits non-zero naming that tool.
- Replaying a release changes no ref; publishing an older release leaves every stable branch where it was; a catalog with another name than `aidd-framework` is refused before anything is pushed.
- The rehearsal on a pull request runs the same command against a throwaway remote with the real host binaries, and pushes nothing to the distribution repository.
- A tool whose binary is missing, hangs, or whose build fails is reported failed and the others still publish.
- The install and compatibility guides list each hosted tool with its commands and pinning syntax, and each tool without a hosted catalog with the evidence why.

## Open Questions

- Answered by measurement (plan.md, open points): a switch preserves nothing a host does not already keep. Claude Code's removal uninstalls the plugins and deletes their options, secrets and data, Copilot's uninstalls them, Codex keeps the plugin at its cached version, and no host reinstalls on add: the switch is remove, add, reinstall.
- Answered by measurement (plan.md, open points): a Claude Code registration named `aidd-marketplace` keeps that name across the rename and updates to the new version, so its removal is only needed to adopt the new name.

## Stakeholders

- Decider: framework maintainer
- Owner: framework maintainers
- Consumer: users installing AIDD through their tool's marketplace

## Context

- Issue #1165
- [Approved brainstorm](brainstorm.md); its legacy-catalog and distinct-name decisions are superseded by this spec
