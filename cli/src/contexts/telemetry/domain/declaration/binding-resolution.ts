import type { BranchConfigBinding } from "../branch-binding.js";
import type { SessionCarry, SessionDeclaration, TaskDeclaration } from "./task-declaration.js";

export type BindingSource = "session-declared" | "session-carried" | "branch";

/** What a piece of work is bound to, and where that comes from. */
export type Binding =
  | {
      readonly state: "bound";
      readonly source: BindingSource;
      readonly task: string | null;
      readonly ticket: string | null;
      /** Declared to have no task. */
      readonly none: boolean;
      /** The session a carried binding came from. */
      readonly carriedFrom?: string;
      readonly declaredAt: string | null;
    }
  | { readonly state: "unbound" };

export interface BindingFacts {
  readonly sessionId: string | null;
  /** The instant asked about: a declaration made after it does not count. */
  readonly at: Date;
  readonly declarations: readonly SessionDeclaration[];
  readonly carries: readonly SessionCarry[];
  readonly branch: BranchConfigBinding | null;
}

type SessionBinding = Extract<Binding, { state: "bound" }>;

/** Of two at one instant, the one written later. */
function latestUpTo<T>(entries: readonly T[], timeOf: (entry: T) => string, at: number): T | null {
  let latest: T | null = null;
  let latestTime = Number.NEGATIVE_INFINITY;
  for (const entry of entries) {
    const time = Date.parse(timeOf(entry));
    if (time <= at && time >= latestTime) {
      latest = entry;
      latestTime = time;
    }
  }
  return latest;
}

function declared(declaration: TaskDeclaration): SessionBinding {
  return {
    state: "bound",
    source: "session-declared",
    task: declaration.task,
    ticket: declaration.ticket,
    none: declaration.none,
    declaredAt: declaration.declared_at,
  };
}

/** A carry binds as the carried session stood when carried, whatever it declared since. */
function sessionBinding({
  facts,
  sessionId,
  at,
  visiting,
}: {
  readonly facts: BindingFacts;
  readonly sessionId: string | null;
  readonly at: number;
  readonly visiting: ReadonlySet<string | null>;
}): SessionBinding | null {
  if (visiting.has(sessionId)) return null;
  const own = latestUpTo(
    facts.declarations.filter((entry) => entry.session_id === sessionId),
    (entry) => entry.declared_at,
    at
  );
  if (own !== null) return declared(own);
  const carry = latestUpTo(
    facts.carries.filter((entry) => entry.session_id === sessionId),
    (entry) => entry.at,
    at
  );
  if (carry === null) return null;
  const from = sessionBinding({
    facts,
    sessionId: carry.from,
    at: Date.parse(carry.at),
    visiting: new Set(visiting).add(sessionId),
  });
  return from === null ? null : { ...from, source: "session-carried", carriedFrom: carry.from };
}

export function resolveBinding(facts: BindingFacts): Binding {
  const session = sessionBinding({
    facts,
    sessionId: facts.sessionId,
    at: facts.at.getTime(),
    visiting: new Set(),
  });
  if (session !== null) return session;
  const branch = facts.branch;
  if (branch !== null) {
    return {
      state: "bound",
      source: "branch",
      task: branch.task,
      ticket: branch.ticket,
      none: branch.none,
      declaredAt: branch.declared_at,
    };
  }
  return { state: "unbound" };
}
