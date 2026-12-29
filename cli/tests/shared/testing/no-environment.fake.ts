import type { EnvironmentReader } from "../../../src/contexts/tools/contract/home-path.js";

export const NO_ENVIRONMENT: EnvironmentReader = () => undefined;

export function environmentReaderOf(values: Readonly<Record<string, string>>): EnvironmentReader {
  return (name) => values[name];
}
