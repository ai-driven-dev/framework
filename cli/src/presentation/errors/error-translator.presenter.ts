import { errorMessage } from "../../shared/domain/describe-error.js";
import { AiddError } from "../../shared/domain/shared.error.js";
import type { Output } from "../terminal/output.model.js";
import { EXIT_CODES, UNCATALOGUED_EXIT } from "./error-exit-codes.presenter.js";
import { MESSAGES } from "./error-messages.presenter.js";

/** Never its class name: a catalogued error through its table entry, any other error by its message. */
export function render(error: unknown): string {
  if (error instanceof AiddError) return MESSAGES[error.code](error, render);
  return errorMessage(error);
}

export function failCommand(output: Output, error: unknown): never {
  output.error(render(error));
  return output.exit(error instanceof AiddError ? EXIT_CODES[error.code] : UNCATALOGUED_EXIT);
}
