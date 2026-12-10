import { reshapeFrontmatter } from "../../../../shared/domain/markdown.js";
import type { LinkSyntax } from "../../../../shared/domain/materialization/link-syntax.js";
import { basename } from "../../../../shared/domain/paths.model.js";
import type { PluginComponentFile } from "../../../../shared/domain/plugin/plugin-distribution.js";
import { flatLinkTarget } from "../flat-layout.js";
import type { TranslatedAiTool } from "../translate-profile.js";
import type { ComponentPlan } from "./component-pipeline.js";
import { chainLinks, relativeLinks } from "./links.js";

/** A command named `<prefix><plugin>:<name>`, its source name stripped of its own prefix. */
export function prefixCommandName(
  content: string,
  at: { source: string; prefix: string; pluginName: string }
): string {
  return reshapeFrontmatter(content, {
    frontmatter: (frontmatter) => {
      const rawName = typeof frontmatter.name === "string" ? frontmatter.name : "";
      const simpleName = stripCommandPrefix(rawName) || basename(at.source);
      return { ...frontmatter, name: `${at.prefix}${at.pluginName}:${simpleName}` };
    },
  });
}

function stripCommandPrefix(name: string): string {
  const match = /^aidd:\d+:(.+)$/.exec(name);
  if (match) return match[1];
  return name.slice(name.lastIndexOf(":") + 1);
}

function withoutName(content: string): string {
  return reshapeFrontmatter(content, {
    frontmatter: ({ name: _name, ...rest }) => rest,
  });
}

/** A command written as a skill sits where the tool's skills do, in a folder named for the command. */
export function commandSource(source: string, { asSkill }: { asSkill?: true }): string {
  if (!asSkill) return source;
  return `skills/${basename(source).replace(/\.md$/, "")}/SKILL.md`;
}

/** A skill is named by its folder and carries only what a skill reads. */
export function asSkillFrontmatter(content: string): string {
  return reshapeFrontmatter(content, {
    frontmatter: ({ description }) => ({ description }),
  });
}

/**
 * Limit: a command's file name is its place, so same-named commands in two folders collide, and in a
 * flat build a command named like a skill collides with it. No plugin ships either.
 */
export function flatCommandPlan(
  { relativePath: source, content }: PluginComponentFile,
  at: {
    plugin: string;
    path: string;
    prefix: string;
    linkSyntax: LinkSyntax;
    unnamed?: true;
    asSkill?: true;
    target?: (pluginRelPath: string) => string;
  }
): ComponentPlan {
  const { plugin, path, prefix, linkSyntax, unnamed, asSkill, target } = at;
  return {
    source,
    path,
    content,
    links: chainLinks(
      { kind: "tool", syntax: linkSyntax },
      target === undefined ? undefined : relativeLinks(path, target)
    ),
    shape: (text) => {
      if (asSkill) return asSkillFrontmatter(text);
      return unnamed
        ? withoutName(text)
        : prefixCommandName(text, { source, prefix, pluginName: plugin });
    },
    ...(asSkill && { namedAfterFolder: true as const }),
  };
}

export function installedCommandPlan(
  file: PluginComponentFile,
  at: { tool: TranslatedAiTool; pluginName: string },
  prefix: string
): ComponentPlan {
  const { tool, pluginName } = at;
  const contract = tool.buildContract("flat");
  const built = contract?.artifacts.commands;
  const carried = built?.supported ? built.commandMarkdown : null;
  return flatCommandPlan(file, {
    plugin: pluginName,
    path: carried?.asSkill
      ? tool.flatInstallPath("skills", pluginName, commandSource(file.relativePath, carried))
      : tool.flatInstallPath("commands", pluginName, file.relativePath),
    prefix: carried?.namePrefix ?? prefix,
    linkSyntax: carried?.linkSyntax ?? tool.linkSyntax,
    unnamed: carried?.unnamed,
    asSkill: carried?.asSkill,
    target:
      contract !== null && built?.supported
        ? (rel) => flatLinkTarget(contract, pluginName, rel)
        : undefined,
  });
}
