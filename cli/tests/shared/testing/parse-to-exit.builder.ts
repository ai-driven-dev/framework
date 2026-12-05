import { type Command, CommanderError } from "commander";
import { outputOf } from "../../../src/presentation/controllers/menu/global-options.controller.js";
import { failCommand } from "../../../src/presentation/errors/error-translator.presenter.js";
import { ExitRequested } from "./capturing-output.fake.js";

/** `ExitRequested` or Commander exits under `exitOverride` are no command failure. */
export async function parseToExit(program: Command, argv: readonly string[]): Promise<void> {
  await program.parseAsync([...argv]).catch((error: unknown) => {
    if (error instanceof CommanderError || error instanceof ExitRequested) throw error;
    return failCommand(outputOf(program), error);
  });
}
