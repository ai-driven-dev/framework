import type { Command } from "commander";
import type { ContainerFactory } from "./global-options.controller.js";

export interface MenuChoice {
  readonly name: string;
  readonly value: string;
  readonly description?: string;
}

export type RunCommand = (argv: string[]) => Promise<number>;

export interface GroupMenuContainer {
  shared: { prompter: { select(message: string, choices: MenuChoice[]): Promise<string> } };
}

interface GroupMenu {
  readonly question: string;
  readonly choices: readonly MenuChoice[];
  readonly containerOf: ContainerFactory<GroupMenuContainer>;
  readonly runCommand: RunCommand;
}

/** Off a terminal, prints the group's help rather than asking a question nobody can answer. */
export function offerGroupMenu(group: Command, menu: GroupMenu): void {
  group.action(async () => {
    if (!process.stdout.isTTY) {
      group.help();
      return;
    }
    const { shared } = await menu.containerOf(process.cwd(), { verbose: false }, undefined);
    const choice = await shared.prompter.select(menu.question, [...menu.choices]);
    await menu.runCommand([group.name(), choice]);
  });
}
