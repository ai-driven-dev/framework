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
      const simpleName = stripCommandPrefix(rawName) || basename(at.source).replace(/\.md$/, "");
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
  return reshapeFrontmatter(content, { frontmatter: ({ name: _name, ...rest }) => rest });
}

/** Limit: a command's file name is its place, so same-named commands in two folders collide. */
export function flatCommandPlan(
  { relativePath: source, content }: PluginComponentFile,
  at: {
    plugin: string;
    path: string;
    prefix: string;
    linkSyntax: LinkSyntax;
    unnamed?: true;
    target?: (pluginRelPath: string) => string;
  }
): ComponentPlan {
  const { plugin, path, prefix, linkSyntax, unnamed, target } = at;
  return {
    source,
    path,
    content,
    links: chainLinks(
      { kind: "tool", syntax: linkSyntax },
      target === undefined ? undefined : relativeLinks(path, target)
    ),
    shape: (text) =>
      unnamed ? withoutName(text) : prefixCommandName(text, { source, prefix, pluginName: plugin }),
  };
}

/** A command as the tool's install writes it: placed, named and linked as its flat build does. */
export function installedCommandPlan(
  file: PluginComponentFile,
  { tool, pluginName }: { tool: TranslatedAiTool; pluginName: string }
): ComponentPlan {
  const contract = tool.buildContract("flat");
  const built = contract?.artifacts.commands;
  if (contract === null || !built?.supported) {
    throw new Error(`${tool.toolId} installs commands its flat build does not carry`);
  }
  const { namePrefix, linkSyntax, unnamed } = built.commandMarkdown;
  return flatCommandPlan(file, {
    plugin: pluginName,
    path: tool.flatInstallPath("commands", pluginName, file.relativePath),
    prefix: namePrefix,
    linkSyntax,
    unnamed,
    target: (rel) => flatLinkTarget(contract, pluginName, rel),
  });
}
