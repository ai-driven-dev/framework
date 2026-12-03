import { UnreadableUserSourceReferencesError } from "../../../shared/domain/shared.error.js";
import type { Logger } from "../../../shared/ports/logger.js";
import type { UserSourceReferences } from "../ports/user-source-references.js";

/** An unreadable `references.json` warns and reads as absent; a refusing caller skips this. */
export class LenientUserSourceReferences implements UserSourceReferences {
  constructor(
    private readonly references: UserSourceReferences,
    private readonly logger: Logger
  ) {}

  addReference(version: string, projectRoot: string): Promise<void> {
    return this.tolerating(undefined, () => this.references.addReference(version, projectRoot));
  }

  removeReference(projectRoot: string): Promise<void> {
    return this.tolerating(undefined, () => this.references.removeReference(projectRoot));
  }

  listAllReferencingProjects(): Promise<readonly string[]> {
    return this.tolerating([], () => this.references.listAllReferencingProjects());
  }

  private async tolerating<T>(fallback: T, action: () => Promise<T>): Promise<T> {
    try {
      return await action();
    } catch (error) {
      if (!(error instanceof UnreadableUserSourceReferencesError)) throw error;
      this.logger.warn("", error);
      return fallback;
    }
  }
}
