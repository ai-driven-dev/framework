import type {
  SessionCarry,
  SessionDeclaration,
  TaskDeclaration,
} from "../../domain/declaration/task-declaration.js";

export interface SessionBindingStore {
  /** Appended, never rewritten: each declaration keeps its own time. */
  append(sessionId: string, declaration: TaskDeclaration): Promise<void>;
  declarations(): Promise<readonly SessionDeclaration[]>;
  carries(): Promise<readonly SessionCarry[]>;
}
