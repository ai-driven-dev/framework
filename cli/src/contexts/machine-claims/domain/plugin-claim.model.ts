import { asPlainObject } from "../../../shared/domain/reading/plain-object.js";
import type { ToolId } from "../../../shared/domain/tool.js";

/** The project roots holding what these claims are on, once each. */
export function holdersOf(
  claims: readonly { readonly dependents: readonly string[] }[]
): readonly string[] {
  return [...new Set(claims.flatMap((claim) => claim.dependents))];
}

/** A claim kept on a host ref: the ref, and the project roots holding it. */
export interface HeldRefClaim {
  readonly ref: string;
  readonly dependents: readonly string[];
}

/** A claim kept on a machine plugin: its name, and the project roots holding it. */
export interface HeldPluginClaim {
  readonly plugin: string;
  readonly dependents: readonly string[];
}

/** A claim a record keeps, on a ref or on a plugin, keyed beside the tool by that ref or name. */
export type HeldClaim = HeldRefClaim | HeldPluginClaim;

const isPluginClaim = (claim: HeldClaim): claim is HeldPluginClaim => "plugin" in claim;

const isRefClaim = (claim: HeldClaim): claim is HeldRefClaim => "ref" in claim;

/** Refuses a list, or a claim, that is not exactly a ref or a plugin with its projects' paths. */
export function readHeldClaims(value: unknown): HeldClaim[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    throw new Error("nativeRegistrations.pluginClaims: expected an array.");
  }
  return value.map(readHeldClaim);
}

function readHeldClaim(item: unknown): HeldClaim {
  const { ref, plugin, dependents } = asPlainObject(item) ?? {};
  if (isRoots(dependents)) {
    if (typeof ref === "string" && plugin === undefined)
      return { ref, dependents: [...dependents] };
    if (typeof plugin === "string" && ref === undefined)
      return { plugin, dependents: [...dependents] };
  }
  throw new Error(
    "nativeRegistrations.pluginClaims: expected a ref or a plugin, and its dependents."
  );
}

function isRoots(value: unknown): value is readonly string[] {
  return Array.isArray(value) && value.every((root) => typeof root === "string");
}

/** The claims a record keeps on its refs, each copied; none when it keeps none. */
export function readHeldRefClaims(value: unknown): HeldRefClaim[] {
  return readHeldClaims(value).filter(isRefClaim);
}

/** The claims on the named plugins. */
export function pluginClaimsNamed(
  claims: readonly HeldClaim[],
  names: readonly string[]
): HeldPluginClaim[] {
  return claims.filter(isPluginClaim).filter((claim) => names.includes(claim.plugin));
}

/** Every claim is copied, never the ones it was given. */
export function withPluginDependent(
  claims: readonly HeldClaim[],
  plugin: string,
  dependent: string
): HeldClaim[] {
  const held = claims.some((claim) => isPluginClaim(claim) && claim.plugin === plugin);
  const copied = claims.map((claim) =>
    isPluginClaim(claim) && claim.plugin === plugin
      ? { plugin, dependents: [...new Set([...claim.dependents, dependent])] }
      : { ...claim, dependents: [...claim.dependents] }
  );
  return held ? copied : [...copied, { plugin, dependents: [dependent] }];
}

export function withoutPluginDependent(
  claims: readonly HeldClaim[],
  plugin: string,
  dependent: string
): { readonly claims: HeldClaim[]; readonly changed: boolean } {
  const holds = (claim: HeldClaim): claim is HeldPluginClaim =>
    isPluginClaim(claim) && claim.plugin === plugin && claim.dependents.includes(dependent);
  if (!claims.some(holds)) return { claims: [...claims], changed: false };
  const released = claims.flatMap((claim): HeldClaim[] => {
    if (!holds(claim)) return [claim];
    const dependents = claim.dependents.filter((root) => root !== dependent);
    return dependents.length === 0 ? [] : [{ plugin, dependents }];
  });
  return { claims: released, changed: true };
}

type OpenClaim = { ref: string; dependents: string[] } | { plugin: string; dependents: string[] };

/** The claims once one run's refs are merged in, and whether the merge changed anything. */
interface MergedRefClaims {
  readonly entries: OpenClaim[];
  readonly changed: boolean;
}

/** The claims on plugins stay as they are; every claim is copied. */
export function mergeRefClaims(
  recorded: readonly HeldClaim[],
  refs: readonly string[],
  dependent: string | undefined
): MergedRefClaims {
  const entries: OpenClaim[] = recorded.map((claim) => ({
    ...claim,
    dependents: [...claim.dependents],
  }));
  let changed = false;
  for (const ref of refs) changed = holdRef(entries, ref, dependent) || changed;
  return { entries, changed };
}

function holdRef(entries: OpenClaim[], ref: string, dependent: string | undefined): boolean {
  const claim = entries.find((candidate) => "ref" in candidate && candidate.ref === ref);
  if (claim === undefined) {
    entries.push({ ref, dependents: dependent === undefined ? [] : [dependent] });
    return true;
  }
  if (dependent === undefined || claim.dependents.includes(dependent)) return false;
  claim.dependents.push(dependent);
  return true;
}

/** The claims whose ref is kept, and every claim on a plugin. */
export function claimsKeeping(
  claims: readonly HeldClaim[],
  keep: (ref: string) => boolean
): HeldClaim[] {
  return claims.filter((claim) => isPluginClaim(claim) || keep(claim.ref));
}

type RecordData = Readonly<Record<string, unknown>>;

/** Splits each record into host data and claims block; a tool left with neither keeps no entry. */
export function splitPluginClaims(records: ReadonlyMap<ToolId, RecordData>): {
  readonly host: Map<ToolId, RecordData>;
  readonly claims: Map<ToolId, unknown>;
} {
  const host = new Map<ToolId, RecordData>();
  const claims = new Map<ToolId, unknown>();
  for (const [toolId, { pluginClaims, ...hostData }] of records) {
    if (Object.keys(hostData).length > 0) host.set(toolId, hostData);
    if (pluginClaims !== undefined && !isEmptyList(pluginClaims)) claims.set(toolId, pluginClaims);
  }
  return { host, claims };
}

function isEmptyList(value: unknown): boolean {
  return Array.isArray(value) && value.length === 0;
}

export function joinPluginClaims(
  host: ReadonlyMap<ToolId, RecordData>,
  claims: ReadonlyMap<ToolId, unknown>
): Map<ToolId, RecordData> {
  const records = new Map<ToolId, RecordData>(host);
  for (const [toolId, pluginClaims] of claims) {
    records.set(toolId, { ...host.get(toolId), pluginClaims });
  }
  return records;
}
