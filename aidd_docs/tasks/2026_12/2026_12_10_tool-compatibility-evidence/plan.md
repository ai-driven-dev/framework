---
objective: "docs/COMPATIBILITY.md gives every tool and surface a status, a host limit behind each ❌, aidd gaps fixed rather than crossed, and the host version its install was replayed against, and a contributor can add a tool from a guide."
status: implemented
---

# Plan: Verified tool compatibility

## Overview

| Field      | Value                                                       |
| ---------- | ----------------------------------------------------------- |
| **Goal**   | Close #978: reasons, runtime evidence, onboarding guide; phase 3 closes it. |
| **Source** | https://github.com/ai-driven-dev/framework/issues/978       |

## Phases

| #   | Phase                     | File                         |
| --- | ------------------------- | ---------------------------- |
| 1   | Every ❌ a host limit      | [`phase-1.md`](./phase-1.md) |
| 2   | Evidence by host version  | [`phase-2.md`](./phase-2.md) |
| 3   | Add-a-tool guide and links | [`phase-3.md`](./phase-3.md) |

## Decisions

| Decision | Why |
| --- | --- |
| A ❌ is only a host limit; an aidd gap is fixed, never crossed | A cross that aidd could deliver is a bug, not compatibility |
| Evidence is a host version, never a date | `.claude/rules/01-standards/2-tracker-ids.md` forbids dates in docs |
| Evidence = install replayed by the weekly host contract | `cli-ci.yml` host-contract matrix replays `cli/tests/fixtures/hosts/<host>-<version>`: the host's plugin add, install, list and remove behave as aidd expects (`recorded-host-behavior.contract.ts`); no surface execution |
| A recorded fixture outside that matrix counts as unverified | Kimi has a fixture but no weekly replay, so its evidence could go stale unseen |
| A host with no fixture reads "unverified", not ✅ | Acceptance: advertised support never rests on generated files alone |
| Instructions/memory column and project/user scope split are out | Memory wiring belongs to `aidd-context:02-project-memory`, not the CLI build; phase 3 opens the follow-up issue |
