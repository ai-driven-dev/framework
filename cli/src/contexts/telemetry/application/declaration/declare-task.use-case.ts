import type {
  DeclarationRequest,
  TaskDeclaration,
} from "../../domain/declaration/task-declaration.js";
import { declarationOf } from "../../domain/declaration/task-declaration.js";
import type { BindingsLock } from "../../ports/bindings/bindings-lock.js";
import type { SessionBindingStore } from "../../ports/bindings/session-binding-store.js";
import type {
  FindConsentedRepository,
  RefusalReason,
} from "../find-consented-repository.use-case.js";
import type { DeclareOnBranch, DeclareOnBranchResult } from "./declare-on-branch.use-case.js";

export interface DeclareTaskRequest {
  readonly cwd: string;
  readonly request: DeclarationRequest;
}

export type DeclareTaskResult =
  | { readonly status: "refused"; readonly reason: RefusalReason }
  | {
      readonly status: "declared";
      readonly declaration: TaskDeclaration;
      /** The session the declaration applies to from now, `null` outside a session. */
      readonly sessionId: string | null;
      readonly branch: DeclareOnBranchResult;
    };

/** Appends a declaration to the running session's bindings. */
export type BindSession = (sessionId: string, declaration: TaskDeclaration) => Promise<void>;

/** The session line appended under the bindings lock. */
export function sessionBindingOf(sessions: SessionBindingStore, lock: BindingsLock): BindSession {
  return (sessionId, declaration) =>
    lock.exclusively(() => sessions.append(sessionId, declaration));
}

interface DeclareTaskDeps {
  readonly repositories: FindConsentedRepository;
  readonly bindSession: BindSession;
  readonly branches: DeclareOnBranch;
  /** `CLAUDE_CODE_SESSION_ID`, read by the composition root; `null` outside a session. */
  readonly sessionId: string | null;
  readonly now: () => Date;
}

/** The snapshot takes the bindings lock, never the ledger's: a person is waiting on this. */
/** An ingest holds the ledger's lock for as long as it reads transcripts. */
export class DeclareTask {
  constructor(private readonly deps: DeclareTaskDeps) {}

  async execute(input: DeclareTaskRequest): Promise<DeclareTaskResult> {
    const repository = await this.deps.repositories.execute(input.cwd);
    if (repository.status === "refused") return repository;
    const declaration = declarationOf(input.request, this.deps.now());
    const { sessionId } = this.deps;
    if (sessionId !== null) await this.deps.bindSession(sessionId, declaration);
    const branch = await this.deps.branches.execute({
      repositoryId: repository.repositoryId,
      root: repository.root,
      declaration,
    });
    return { status: "declared", declaration, sessionId, branch };
  }
}
