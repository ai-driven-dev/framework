import { vi } from "vitest";
import { registrationRecordRules } from "../../../../src/composition/contexts/installation.js";

type RecordRules = typeof registrationRecordRules;

/** Stamped on every rewrite so a test can tell a record the host rewrote from one the use case built itself. */
export const REWRITTEN_BINARY = "rewritten-by-the-host";

type CallOf<Rule extends keyof RecordRules> = (...asked: Parameters<RecordRules[Rule]>) => void;

/** A mock cannot keep a rule's generic signature, so the rule itself is an arrow that calls the spy. */
export function spiedRecordRules() {
  const withoutRef = vi.fn<CallOf<"withoutRef">>();
  const withoutClaimedRef = vi.fn<CallOf<"withoutClaimedRef">>();
  const withoutMarketplace = vi.fn<CallOf<"withoutMarketplace">>();
  const rules: RecordRules = {
    ...registrationRecordRules,
    withoutRef: (record, ref) => {
      withoutRef(record, ref);
      return { ...record, binary: REWRITTEN_BINARY };
    },
    withoutClaimedRef: (record, ref) => {
      withoutClaimedRef(record, ref);
      return { ...record, binary: REWRITTEN_BINARY, pluginClaims: record.pluginClaims ?? [] };
    },
    withoutMarketplace: (record, alias) => {
      withoutMarketplace(record, alias);
      return { ...record, binary: REWRITTEN_BINARY, pluginClaims: record.pluginClaims ?? [] };
    },
  };
  return { rules, withoutRef, withoutClaimedRef, withoutMarketplace };
}
