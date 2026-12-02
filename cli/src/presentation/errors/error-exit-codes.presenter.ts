import { MESSAGES } from "./error-messages.presenter.js";

export const UNCATALOGUED_EXIT = 1;

/** Every catalogued error exits 1; one that must end otherwise is overridden here, the one place that maps an error to its exit code. */
export const EXIT_CODES: Readonly<Record<string, number>> = Object.fromEntries(
  Object.keys(MESSAGES).map((code) => [code, 1])
);
