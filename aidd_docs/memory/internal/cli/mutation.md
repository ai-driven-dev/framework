---
description: CLI mutation testing
---

# CLI Mutation

Stryker, one scope per context plus `shared` and `shared-infrastructure`. `cli/mutation-scopes.json` declares the scopes, and its `$comment` holds the floor and scheduling rules. Run one scope with `pnpm test:mutation:<scope>`.
