import { MESSAGES } from "./error-messages.presenter.js";

export const UNCATALOGUED_EXIT = 1;

/** Every catalogued error exits 1; an override here is the one place mapping error to exit code. */
export const EXIT_CODES: Readonly<Record<string, number>> = Object.fromEntries(
  Object.keys(MESSAGES).map((code) => [code, 1])
);
