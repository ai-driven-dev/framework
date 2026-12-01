# 02 - Add or change a command

## Process

1. **Load.** Read [architecture.md](../references/architecture.md) and the `references/contexts/<ctx>.md` of each context the command reaches.
2. **Controller.** Write `register<Name>Command(program, containerOf)` in `src/presentation/controllers/<name>.controller.ts`, typed `ContainerFactory<NameContainer>`, a narrow interface the controller exports, nested by container context, over the members it reads. Model: `update.controller.ts`.
   - A top-level command is registered in `src/presentation/controllers/menu/register-commands.controller.ts`.
   - A subcommand of a group registers in that group's controller and its `MENU` entry, for example `src/presentation/controllers/plugin/plugin.controller.ts`.
   - It parses options, calls one scenario or one use case through `containerOf`, and prints with a presenter from `src/presentation/presenters/`.
3. **Scenario.** Logic coordinating several contexts is a scenario in `src/orchestration/<area>/`, with no business rule.
4. **Use case.** Logic of one concept is a use case in its owning context ([03-domain.md](03-domain.md)), taking an `XRequest` and returning an `XResult` declared in the same file. Model: `src/contexts/auth/application/log-in.use-case.ts`.
5. **Wire.** Add the member to the controller's container interface and wire it in `src/composition/contexts/<ctx>.ts`, or `src/composition/orchestration/` for a scenario. `src/cli.ts` builds `containerOf`.
6. **Online.** A command that touches the network joins `ONLINE_COMMAND_PATHS` in `src/presentation/hooks/update-notice-hooks.ts`; any other command works offline.
7. **Failure.** Follow [04-failure.md](04-failure.md).
8. **Help surface.** A new or renamed subcommand changes `tests/golden/snapshots/help/surface.json`: run `pnpm golden:update help-surface` and read the diff.
9. **Tests.** Add an e2e under `tests/e2e/` only for a journey no lower level proves, at the levels of [05-test.md](05-test.md).
