import { JsoncWriter } from "../../../src/contexts/tools/infrastructure/jsonc-writer.adapter.js";

/** The rewrite the composition root hands a config file merger, for tests built outside it. */
export const KEEPING_COMMENTS = new JsoncWriter();
