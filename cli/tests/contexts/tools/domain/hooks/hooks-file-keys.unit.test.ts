import { describe, expect, it } from "vitest";
import { holdsKeyBesides } from "../../../../../src/contexts/tools/domain/hooks/hooks-file-keys.js";

describe("a hooks file holding a key besides the ones its format owns", () => {
  it.each([
    ['{"version":1,"hooks":{}}', false],
    ['{"version":1,"hooks":{},"mine":1}', true],
    ["{}", false],
    ["[]", false],
    ["{ not json", true],
  ])("%s -> %s", (content, expected) => {
    expect(holdsKeyBesides(content, ["version", "hooks"])).toBe(expected);
  });
});
