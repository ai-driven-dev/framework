import type { IdentityVerifier } from "../../../../src/contexts/auth/ports/identity-verifier.js";
import { AuthenticationError } from "../../../../src/shared/domain/shared.error.js";

/** Refuses any unknown token the way GitHub does and never prints one. */
export class FakeIdentityVerifier implements IdentityVerifier {
  readonly seen: string[] = [];

  constructor(private readonly logins: Readonly<Record<string, string>> = {}) {}

  async verifyToken(token: string): Promise<string> {
    this.seen.push(token);
    const login = this.logins[token];
    if (login === undefined) throw new AuthenticationError("GitHub API");
    return login;
  }
}
