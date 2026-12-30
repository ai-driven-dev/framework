import { expect } from "vitest";
import { render } from "../../../src/presentation/errors/error-translator.presenter.js";

/** Matches by the words the CLI says: the error class no longer carries them. */
export function saying(words: string | RegExp) {
  return expect.toSatisfy((thrown: unknown) => {
    const said = render(thrown);
    return typeof words === "string" ? said.includes(words) : words.test(said);
  });
}
