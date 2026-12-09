import { describe, expect, it } from "vitest";
import {
  injectTokenIntoUrl,
  withoutCredentials,
} from "../../../../src/contexts/distribution/domain/inject-token.model.js";

describe("injectTokenIntoUrl, Azure DevOps", () => {
  it("uses an empty user with the token as password", () => {
    expect(injectTokenIntoUrl("https://dev.azure.com/org/repo", "tok")).toBe(
      "https://:tok@dev.azure.com/org/repo"
    );
  });
});

describe("stripping credentials from a URL or a message", () => {
  it("strips a credential from an http URL as well", () => {
    expect(withoutCredentials("http://user:pw@host/repo.git")).toBe("http://host/repo.git");
  });

  it("strips the credential of every address a message names", () => {
    expect(
      withoutCredentials(
        "fatal: https://tok3n@host.invalid/a.git and http://u:p@other.invalid/b.git"
      )
    ).toBe("fatal: https://host.invalid/a.git and http://other.invalid/b.git");
  });

  it("strips only the credential of an address, never the text between it and a later at sign", () => {
    expect(withoutCredentials("https://host failed for ops@example.com")).toBe(
      "https://host failed for ops@example.com"
    );
  });

  it("leaves an at sign in the path of an address alone", () => {
    expect(withoutCredentials("https://host/users/@me/repo.git")).toBe(
      "https://host/users/@me/repo.git"
    );
  });

  it("leaves a URL carrying no credential alone", () => {
    expect(withoutCredentials("https://host/repo.git")).toBe("https://host/repo.git");
  });
});
