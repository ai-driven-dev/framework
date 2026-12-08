import { join } from "node:path";
import { whenAbsent } from "../../../../../shared/domain/reading/json-file.js";
import type { FileReader } from "../../../../../shared/ports/file-reader.js";
import type { FileWriter } from "../../../../../shared/ports/file-writer.js";
import type { RulesIndexAnswers } from "../../../../tools/contract/tool-profile.js";
import type { AddPluginRequest } from "../add-plugin-request.js";

/** Refuses a file whose block a person broke, and leaves it as it was. */
export async function listRulesIn(
  fs: FileReader & FileWriter,
  path: string,
  { index, glob }: { readonly index: RulesIndexAnswers; readonly glob: string }
): Promise<void> {
  const existing = await whenAbsent(() => fs.readFile(path), null);
  const content = index.withGlob(existing, glob);
  if (content !== existing) await fs.writeFile(path, content);
}

/** Takes `glob` out of the guidance file at `path`, the file going when nothing else was in it. */
export async function unlistRulesIn(
  fs: FileReader & FileWriter,
  path: string,
  { index, glob }: { readonly index: RulesIndexAnswers; readonly glob: string }
): Promise<void> {
  const existing = await whenAbsent(() => fs.readFile(path), undefined);
  if (existing === undefined) return;
  const content = index.withoutGlob(existing, glob);
  if (content === existing) return;
  if (content === "") await fs.deleteFile(path);
  else await fs.writeFile(path, content);
}

export async function syncPlacedRules(
  fs: FileReader & FileWriter,
  { dist, tool, projectRoot }: Pick<AddPluginRequest, "dist" | "tool" | "projectRoot">,
  files: readonly { readonly relativePath: string }[]
): Promise<void> {
  const index = tool.rulesIndex();
  if (index === null) return;
  await syncRulesListing(fs, { index, projectRoot }, { plugin: dist.manifest.name, files });
}

/** Refuses a broken block before any file is written. */
export async function syncRulesListing<F extends { readonly relativePath: string }>(
  fs: FileReader & FileWriter,
  at: { readonly index: RulesIndexAnswers; readonly projectRoot: string },
  placed: { readonly plugin: string; readonly files: readonly F[] }
): Promise<F[]> {
  const { index, projectRoot } = at;
  const glob = index.globOf(placed.plugin);
  if (glob === null) return [];
  const rules = placed.files.filter(
    (file) => index.globIn(placed.plugin, [file.relativePath]) !== null
  );
  const path = join(projectRoot, index.relativePath);
  if (rules.length === 0) await unlistRulesIn(fs, path, { index, glob });
  else await listRulesIn(fs, path, { index, glob });
  return rules;
}
