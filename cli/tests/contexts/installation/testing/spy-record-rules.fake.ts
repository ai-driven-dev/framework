import { vi } from "vitest";
import { registrationRecordRules } from "../../../../src/composition/contexts/installation.js";

type RecordRules = typeof registrationRecordRules;

/** Tells a record the host rewrote from one the use case built. */
export const REWRITTEN_BINARY = "rewritten-by-the-host";

type CallOf<Rule extends keyof RecordRules> = (...asked: Parameters<RecordRules[Rule]>) => void;

/** A mock cannot keep a generic signature, so the rule is an arrow calling the spy. */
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
