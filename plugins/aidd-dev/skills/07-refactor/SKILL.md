---
name: 07-refactor
description: Improve code across three axes (cleanup, performance, architecture) by scanning and fixing, or applying a pushed audit report. Use when the user wants to refactor, optimize, or remove code. Not for read-only diagnosis or adding tests.
argument-hint: scope | audit
---

# Skill: refactor

The act-side of code improvement: it changes code to make it better. Behavior-preserving on every axis.

## Actions

| #   | Action         | Axis         | Lens                                                       |
| --- | -------------- | ------------ | ---------------------------------------------------------- |
| 01  | [01-performance.md](actions/01-performance.md) | performance  | N+1, hot paths, batching, memoization, unnecessary I/O      |
| 03  | [03-cleanup.md](actions/03-cleanup.md) | code-quality | clean code: rename, extract, DRY, dead code, complexity     |
| 04  | [04-architecture.md](actions/04-architecture.md) | architecture | extract layers, fix coupling, enforce boundaries            |

Run the one axis named, or offer all applicable when the request is unscoped.
Before running an action, read its file in `actions/`, not only the table or assets.

## Transversal rules

- Scope: run the one named axis, or for an unscoped request ask once "all applicable axes, or one?" before running. A request to delete or remove code runs `cleanup` directly, with no axis question. Never silently default to one axis.
- Pin first: the scope's behavior is pinned by tests before any code changes. Standalone, with none pinned, stop and ask for `/aidd-dev:06-test` characterize on the scope; a caller that pins it, such as the refactor flow, owns the proof the behavior is preserved.
- Behavior-preserving: public inputs and outputs stay identical, and a pinned test is never edited.
- Audit-fed, optional: when the caller pushes an audit report (a path under `aidd_docs/tasks/<yyyy_mm>/<yyyy_mm_dd>_audit/` or pasted findings), take its findings for this axis as the fix list and skip the scan. The bridge is the report artifact; this skill never loads or calls another skill. The audit `code-quality` pillar feeds the `cleanup` axis; the other axes map by name. A `security` finding is out of scope: it changes behavior, so it belongs to a bug fix.
- Severity uses the shared 3-level scale: 🔴 critical, 🟡 major, 🟢 minor.
- Stay inside the axis: dependency upgrades and UI redesign are out of scope. Pin the behavior before changing code and never edit a pinned test.
