import { basename } from "../paths.model.js";

export function agentStem(agentFile: string): string {
  return agentFile.replace(/(\.agent)?\.md$/, "");
}

/** Two plugins' agents of one file name stay two agents. */
export function pluginAgentName(plugin: string, agentFile: string): string {
  return `${plugin}-${agentStem(agentFile)}`;
}

/** A skill is nested under its plugin (every name below it survives, so a script's `require()` still resolves) or prefixed by it on a single-level scan; flat mode carries no `<plugin>/` segment on an agent. */
export interface FlatArtifactLayout {
  readonly directory: string;
  readonly skillsDir: string;
  readonly agentsDir: string;
  readonly skills: "nested" | "single-level";
  readonly rulesDir: string;
  /** For a tool reading no frontmatter, or one whose `ruleMarkdown` writes the frontmatter it reads. */
  readonly rules: "nested" | "top-level-no-frontmatter" | "top-level";
  readonly agent: { readonly ext: string } | { readonly folderFile: string };
}

export function flatArtifactLayout(
  directory: string,
  parts: Pick<FlatArtifactLayout, "skills" | "agent"> &
    Partial<Pick<FlatArtifactLayout, "skillsDir" | "agentsDir" | "rulesDir" | "rules">>
): FlatArtifactLayout {
  return {
    directory,
    skillsDir: parts.skillsDir ?? `${directory}skills/`,
    agentsDir: parts.agentsDir ?? `${directory}agents/`,
    rulesDir: parts.rulesDir ?? `${directory}rules/`,
    skills: parts.skills,
    rules: parts.rules ?? "nested",
    agent: parts.agent,
  };
}

export function flatSkillPath(
  layout: FlatArtifactLayout,
  plugin: string,
  skillRelPath: string
): string {
  const rest = skillRelPath.replace(/^skills\//, "");
  return layout.skills === "nested"
    ? `${layout.skillsDir}${plugin}/${rest}`
    : `${layout.skillsDir}${plugin}-${rest}`;
}

export function flatAgentFilePath(
  layout: FlatArtifactLayout,
  plugin: string,
  agentFile: string
): string {
  const name = pluginAgentName(plugin, agentFile.replace(/^agents\//, ""));
  return "folderFile" in layout.agent
    ? `${layout.agentsDir}${name}/${layout.agent.folderFile}`
    : `${layout.agentsDir}${name}${layout.agent.ext}`;
}

export function belowSection(section: string, path: string): string {
  return path.startsWith(`${section}/`) ? path.slice(section.length + 1) : path;
}

export const statesRuleScope = ({ rules }: Pick<FlatArtifactLayout, "rules">): boolean =>
  rules === "top-level-no-frontmatter";

export function flatSectionPath(
  layout: FlatArtifactLayout,
  section: "commands" | "agents" | "rules" | "skills",
  { plugin, name }: { readonly plugin: string; readonly name: string }
): string {
  if (section === "skills") return flatSkillPath(layout, plugin, name);
  if (section === "agents") return flatAgentFilePath(layout, plugin, name);
  const top = flatRulesPlacement(layout, plugin);
  if (section === "rules" && top !== null) return `${top.prefix}${name.replaceAll("/", "-")}`;
  const file = section === "commands" ? basename(name) : name;
  return `${layout.directory}${section}/${plugin}/${file}`;
}

/** Limit: a tool whose rules carry their own frontmatter (`top-level`) gets a glob too, which a config lists only if the tool declares a config artifact; neither does. */
export function flatRulesPlacement(
  layout: FlatArtifactLayout,
  plugin: string
): { readonly prefix: string; readonly glob: string } | null {
  if (layout.rules === "nested") return null;
  const prefix = `${layout.rulesDir}${plugin}-`;
  return { prefix, glob: `${prefix}*.md` };
}

export function rulesGlobOf(
  placement: { readonly prefix: string; readonly glob: string } | null,
  paths: Iterable<string>
): string | null {
  if (placement === null) return null;
  for (const path of paths) if (path.startsWith(placement.prefix)) return placement.glob;
  return null;
}

/** Limit: a flat single-level artifact is owned by the `<plugin>-` prefix, so plugin "aidd" also claims a sibling "aidd-x"'s artifacts; no framework plugin name is a prefix of another. */
export function ownsFlatArtifact(
  layout: FlatArtifactLayout,
  relativePath: string,
  plugin: string
): boolean {
  const below = (dir: string): string | null =>
    relativePath.startsWith(dir) ? relativePath.slice(dir.length) : null;
  const skill = below(layout.skillsDir);
  if (skill !== null) return skill.startsWith(`${plugin}${layout.skills === "nested" ? "/" : "-"}`);
  if (rulesGlobOf(flatRulesPlacement(layout, plugin), [relativePath]) !== null) return true;
  if (relativePath.startsWith(flatSectionPath(layout, "commands", { plugin, name: "" }))) {
    return true;
  }
  return below(layout.agentsDir)?.startsWith(`${plugin}-`) ?? false;
}

export function genericFlatHooksFile(hooksPrefix: string, plugin: string): string {
  return `${hooksPrefix}${plugin}.hooks.json`;
}

export function genericFlatHooksScriptPath(
  hooksPrefix: string,
  plugin: string,
  scriptRelPath: string
): string {
  return `${hooksPrefix}${plugin}/${scriptRelPath}`;
}

export function flatMcpKeyPrefix(plugin: string): string {
  return `${plugin}-`;
}

/** Kept apart from the per-plugin hooks tree, so renaming it to the plugin's name never collides with another plugin's. */
export interface FlatHooksLoaderEntry {
  readonly dir: string;
  readonly baseName: string;
}

/** A script named `loaderEntry.baseName` lands flat in `loaderEntry.dir` under the plugin's own name; every other script is namespaced under `perPluginHooksDir`; `null` means no such convention. */
export function flatHooksPathWithLoaderEntry({
  perPluginHooksDir,
  loaderEntry,
  plugin,
  hooksRelativePath,
}: {
  perPluginHooksDir: string;
  loaderEntry: FlatHooksLoaderEntry | null;
  plugin: string;
  hooksRelativePath: string;
}): string {
  const rest = hooksRelativePath.replace(/^hooks\//, "");
  if (loaderEntry !== null && rest === loaderEntry.baseName) {
    return `${loaderEntry.dir}${plugin}.js`;
  }
  return genericFlatHooksScriptPath(perPluginHooksDir, plugin, rest);
}

export function flatHooksRoutePath(
  route: { readonly scriptsDir: string; readonly loaderEntry?: FlatHooksLoaderEntry },
  plugin: string,
  relPath: string
): string {
  const { scriptsDir, loaderEntry } = route;
  if (loaderEntry !== undefined) {
    return flatHooksPathWithLoaderEntry({
      perPluginHooksDir: scriptsDir,
      loaderEntry,
      plugin,
      hooksRelativePath: relPath,
    });
  }
  // Limit: a flat tool without a loader entry places `hooks/<plugin>.hooks.json` at `<dir><plugin>.hooks.json`; real plugins ship only `hooks/hooks.json`.
  if (relPath === `hooks/${plugin}.hooks.json`) return genericFlatHooksFile(scriptsDir, plugin);
  return genericFlatHooksScriptPath(scriptsDir, plugin, relPath.replace(/^hooks\//, ""));
}
