#!/usr/bin/env node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Instrumenter } from "@stryker-mutator/instrumenter";

const CLI_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function sourceFiles() {
  const out = [];
  const walk = (dir, named) => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) walk(full, `${named}/${entry}`);
      else if (entry.endsWith(".ts")) out.push(`${named}/${entry}`);
    }
  };
  walk(join(CLI_ROOT, "src"), "src");
  return out.sort();
}

const SILENT = { debug() {}, info() {}, warn() {}, error() {}, isDebugEnabled: () => false };

/** A line count says nothing of it: a long comment has no mutant and a declaration table has one per literal. */
export async function mutantCountOf(content, name = "file.ts") {
  const { mutants } = await new Instrumenter(SILENT).instrument([{ name, mutate: true, content }], {
    plugins: null,
    excludedMutations: [],
    ignorers: [],
  });
  return mutants.length;
}

/** A lookup, so partition stays synchronous. */
export async function scopeWeights(mutate, files) {
  const counts = new Map();
  for (const path of scopeFiles(mutate, files)) {
    counts.set(path, await mutantCountOf(readFileSync(join(CLI_ROOT, path), "utf8"), path));
  }
  return (path) => counts.get(path) ?? 0;
}

/** `**` crosses directories, `*` does not. */
export function matchesGlob(glob, path) {
  const pattern = glob
    .split("/**/")
    .map((segment) => segment.split("*").map(escapeGlobLiteral).join("[^/]*"))
    .join("/(?:.*/)?");
  return new RegExp(`^${pattern}$`).test(path);
}

function escapeGlobLiteral(literal) {
  return literal.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
}

export function inScope(mutate, path) {
  const globs = [mutate].flat();
  return (
    globs.some((glob) => !glob.startsWith("!") && matchesGlob(glob, path)) &&
    !globs.some((glob) => glob.startsWith("!") && matchesGlob(glob.slice(1), path))
  );
}

export function scopeFiles(mutate, files) {
  return files.filter((path) => inScope(mutate, path)).sort();
}

/** Ties break by path and by shard number, so the same files at the same weights give the same shards on every machine. */
export function partition(mutate, files, of, weightOf) {
  const weighted = scopeFiles(mutate, files)
    .map((path) => ({ path, weight: weightOf(path) }))
    .sort((a, b) => b.weight - a.weight || (a.path < b.path ? -1 : 1));
  const shards = Array.from({ length: of }, () => ({ weight: 0, files: [] }));
  for (const { path, weight } of weighted) {
    const lightest = shards.reduce((min, shard) => (shard.weight < min.weight ? shard : min));
    lightest.files.push(path);
    lightest.weight += weight;
  }
  return shards.map((shard) => shard.files.sort());
}

export async function cutScope(mutate, files, of) {
  return partition(mutate, files, of, await scopeWeights(mutate, files));
}

export function shardFiles(mutate, files, shard, of, weightOf) {
  return partition(mutate, files, of, weightOf)[shard - 1];
}

/** Each file is in exactly one shard, so nothing overlaps. */
export function mergeReports(reports) {
  return { files: Object.assign({}, ...reports.map((report) => report.files ?? {})) };
}

/** A missing or drifted shard would lift the score by leaving mutants out. */
export function aggregateVerdict({ mutate, files, of, shards, weightOf }) {
  for (let shard = 1; shard <= of; shard += 1) {
    const found = shards.find((candidate) => candidate.manifest.shard === shard);
    if (found === undefined) return `shard ${shard} of ${of} is missing`;
    if (found.manifest.of !== of)
      return `shard ${shard} was cut in ${found.manifest.of}, not ${of}`;
    const expected = shardFiles(mutate, files, shard, of, weightOf);
    const mutated = [...found.manifest.files].sort();
    if (JSON.stringify(mutated) !== JSON.stringify(expected)) {
      return `shard ${shard} of ${of} mutated other files than the partition gives it`;
    }
  }
  const mutants = Object.values(mergeReports(shards.map((s) => s.report)).files).flatMap(
    (file) => file.mutants
  ).length;
  return mutants === 0 ? "the shards hold no mutant" : null;
}
