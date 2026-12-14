"use strict";
const cp = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const GIT_MAX_OUTPUT_MEBIBYTES = 64;
const GIT_MAX_OUTPUT_BYTES = GIT_MAX_OUTPUT_MEBIBYTES * 1024 * 1024;
// Outside a git repository nothing says what is ignored, so these generated trees stay skipped by name.
const SKIPPED_DIRS = new Set([".git", "node_modules", "worktrees", ".specstory", ".stryker-tmp", ".e2e-build", ".aidd"]);
const SKIPPED_DIR_PREFIXES = [".tmp-check-markdown-links-"];
// Synthetic mock references, meant not to resolve.
const DEFAULT_IGNORES = ["cli/tests/fixtures"];
const MARKDOWN_EXTENSIONS = new Set([".md", ".mdx"]);

/**
 * The files git would track under `root`, absolute: tracked plus untracked and not ignored, by
 * .gitignore, .git/info/exclude and the global excludes. Null outside a git repository.
 * A nested checkout lists as its folder (trailing slash), never its files.
 */
function gitVisibleFiles(root) {
  // The session's own GIT_ variables (a hook's index file) never redirect git to another repository.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("GIT_")));
  try {
    const listing = cp.execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: root, env, encoding: "utf8", maxBuffer: GIT_MAX_OUTPUT_BYTES, stdio: ["ignore", "pipe", "ignore"] });
    return listing.split("\0").filter((entry) => entry && !entry.endsWith("/")).map((entry) => path.resolve(root, entry));
  } catch {
    return null;
  }
}

function linkChecker(ROOT) {
  function normalizePathForDisplay(filePath) {
    const relative = path.relative(ROOT, filePath).replaceAll(path.sep, "/");
    return relative || ".";
  }

  function normalizeForMatch(filePath) {
    return path.resolve(ROOT, filePath);
  }

  function pathStartsWith(candidate, parent) {
    const relative = path.relative(parent, candidate);
    return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
  }

  function isIgnored(filePath, ignoredPaths) {
    const absolute = path.resolve(filePath);
    return ignoredPaths.some((ignoredPath) => pathStartsWith(absolute, ignoredPath));
  }

  function collectMarkdownFiles(inputPaths, ignoredPaths = []) {
    const files = [];
    const normalizedIgnores = ignoredPaths.map((ignoredPath) => normalizeForMatch(ignoredPath));
    const missingInputs = inputPaths.filter((inputPath) => !fs.existsSync(path.resolve(ROOT, inputPath)));

    if (missingInputs.length > 0) {
      throw new Error(`Path not found: ${missingInputs.join(", ")}`);
    }

    const visible = gitVisibleFiles(ROOT);
    const visibleSet = visible && new Set(visible);

    function visit(currentPath) {
      const absolute = path.resolve(ROOT, currentPath);
      if (!fs.existsSync(absolute)) {
        return;
      }

      if (isIgnored(absolute, normalizedIgnores)) {
        return;
      }

      const stat = fs.statSync(absolute);
      if (stat.isDirectory()) {
        if (visibleSet) {
          // Git already decided what is generated: only its files are judged.
          for (const file of visible) {
            if (pathStartsWith(file, absolute) && file !== absolute) visit(file);
          }
          return;
        }
        const basename = path.basename(absolute);
        if (SKIPPED_DIRS.has(basename) || SKIPPED_DIR_PREFIXES.some((prefix) => basename.startsWith(prefix))) {
          return;
        }

        for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
          visit(path.join(absolute, entry.name));
        }
        return;
      }

      if (stat.isFile() && (!visibleSet || visibleSet.has(absolute)) && MARKDOWN_EXTENSIONS.has(path.extname(absolute).toLowerCase())) {
        files.push(absolute);
      }
    }

    for (const inputPath of inputPaths) {
      visit(inputPath);
    }

    return files.sort((a, b) => normalizePathForDisplay(a).localeCompare(normalizePathForDisplay(b)));
  }

  function lineNumberAt(content, index) {
    return content.slice(0, index).split("\n").length;
  }

  function stripTrailingPunctuation(target) {
    return target.replace(/[.,;:]+$/u, "");
  }

  function splitMarkdownTarget(rawTarget) {
    const trimmed = rawTarget.trim();
    if (trimmed.startsWith("<") && trimmed.endsWith(">")) {
      return trimmed;
    }
    return trimmed.split(/\s+/u)[0];
  }

  function extractLinks(content) {
    const links = [];
    const markdownLinkPattern = /!?\[[^\]\n]*\]\(([^)\n]+)\)/gu;
    const atPathPattern = /(^|[\n\r][ \t>*-]*)@([^\s`)\]},;]+)/gu;
    const srcPathPattern = /\bsrc:\s*([^\s`)\]},;]+)/gu;

    for (const match of content.matchAll(markdownLinkPattern)) {
      links.push({
        raw: splitMarkdownTarget(match[1]),
        index: match.index,
        kind: "markdown",
      });
    }

    for (const match of content.matchAll(atPathPattern)) {
      links.push({
        raw: `@${stripTrailingPunctuation(match[2])}`,
        index: match.index + match[1].length,
        kind: "agent-import",
      });
    }

    for (const match of content.matchAll(srcPathPattern)) {
      links.push({
        raw: stripTrailingPunctuation(match[1]),
        index: match.index,
        kind: "src",
      });
    }

    return links;
  }

  function isIgnoredTarget(target) {
    if (!target) {
      return true;
    }

    if (target.startsWith("<") && target.endsWith(">")) {
      return true;
    }

    if (/[<>]/u.test(target)) {
      return true;
    }

    if (target.startsWith("#")) {
      return true;
    }

    if (/^(mailto|tel):/iu.test(target)) {
      return true;
    }

    if (/[*?[\]]/u.test(target)) {
      return true;
    }

    if (/^\$[\w_]+/u.test(target)) {
      return true;
    }

    if (/\{\{[^}]+\}\}/u.test(target)) {
      return true;
    }

    if (!target.includes("/") && !target.includes(".") && !target.startsWith("..")) {
      return true;
    }

    return false;
  }

  function stripAnchor(target) {
    const hashIndex = target.indexOf("#");
    return hashIndex === -1 ? target : target.slice(0, hashIndex);
  }

  function anchorOf(target) {
    const hashIndex = target.indexOf("#");
    return hashIndex === -1 ? "" : target.slice(hashIndex + 1);
  }

  /** GitHub's rule: nothing is collapsed, so a leading emoji leaves its hyphen and `&` two. */
  function headingSlug(text) {
    return text
      .replace(/\[([^\]]*)\]\([^)]*\)/gu, "$1")
      .toLowerCase()
      .replace(/[^\p{L}\p{N} _-]/gu, "")
      .replaceAll(" ", "-");
  }

  /** Both the bare slug and the `-1`, `-2` numbered one resolve. */
  function headingSlugs(absolutePath) {
    const slugs = new Set();
    const seen = new Map();
    let inFence = false;

    for (const line of fs.readFileSync(absolutePath, "utf8").split("\n")) {
      if (/^\s*(```|~~~)/u.test(line)) {
        inFence = !inFence;
        continue;
      }
      if (inFence) continue;

      const heading = line.match(/^ {0,3}#{1,6}\s+(.*?)\s*#*\s*$/u);
      if (!heading) continue;

      const base = headingSlug(heading[1]);
      if (!base) continue;

      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      slugs.add(count === 0 ? base : `${base}-${count}`);
    }

    return slugs;
  }

  function safeDecodeUri(target) {
    try {
      return decodeURI(target);
    } catch {
      return target;
    }
  }

  function isRemoteUrl(target) {
    return /^https?:\/\//iu.test(target);
  }

  function resolveLocalPath(target, sourceFile) {
    const withoutAnchor = stripAnchor(target);
    if (!withoutAnchor) {
      return { ignored: true };
    }

    const decoded = safeDecodeUri(withoutAnchor);
    if (path.isAbsolute(decoded)) {
      return { absolute: path.resolve(ROOT, decoded.slice(1)) };
    }

    const absolute = path.resolve(path.dirname(sourceFile), decoded);
    const sourceRelative = normalizePathForDisplay(sourceFile);
    const assetTemplateMatch = sourceRelative.match(/^(plugins\/[^/]+\/skills\/[^/]+\/assets)\/.+$/u);
    if (assetTemplateMatch) {
      const generatedTemplateAbsolute = path.resolve(ROOT, assetTemplateMatch[1], "templates", decoded);
      if (!fs.existsSync(absolute) && fs.existsSync(generatedTemplateAbsolute)) {
        return { absolute: generatedTemplateAbsolute };
      }
      // A *-template.md links to siblings emitted at runtime: a dot-relative miss is a placeholder.
      if (!fs.existsSync(absolute) && /-template\.md$/u.test(sourceRelative) && /^\.\.?\//u.test(decoded)) {
        return { ignored: true };
      }
    }

    if (normalizePathForDisplay(sourceFile).startsWith(".github/")) {
      const repoRootAbsolute = path.resolve(ROOT, decoded);
      if (!fs.existsSync(absolute) && fs.existsSync(repoRootAbsolute)) {
        return { absolute: repoRootAbsolute };
      }
    }

    return { absolute };
  }

  function problemForTarget(target, sourceFile) {
    const validationTarget = target.startsWith("@") ? target.slice(1) : target;

    if (isIgnoredTarget(validationTarget)) {
      return null;
    }

    if (isRemoteUrl(validationTarget)) {
      return null;
    }

    const resolved = resolveLocalPath(validationTarget, sourceFile);
    if (resolved.ignored) {
      return null;
    }

    if (!pathStartsWith(resolved.absolute, ROOT)) {
      const repoRelative = path.relative(ROOT, resolved.absolute).replaceAll(path.sep, "/");
      return {
        raw: target,
        reason: "cross-repo-relative-link",
        suggestion: `https://github.com/ai-driven-dev/framework/blob/main/${repoRelative.replace(/^(\.\.\/)+/u, "")}`,
      };
    }

    if (!fs.existsSync(resolved.absolute)) {
      return { raw: target, reason: "local-path-not-found" };
    }

    // Check a fragment only once the file resolves; `#L119` is GitHub's line fragment, no heading.
    const anchor = /^L\d+(-L\d+)?$/u.test(anchorOf(validationTarget)) ? "" : anchorOf(validationTarget);
    if (anchor && MARKDOWN_EXTENSIONS.has(path.extname(resolved.absolute).toLowerCase())) {
      if (!headingSlugs(resolved.absolute).has(safeDecodeUri(anchor).toLowerCase())) {
        return { raw: target, reason: "anchor-not-found" };
      }
    }

    return null;
  }

  function checkFile(filePath) {
    const content = fs.readFileSync(filePath, "utf8");
    const links = extractLinks(content);
    const problems = [];

    for (const link of links) {
      const problem = problemForTarget(link.raw, filePath);
      if (!problem) {
        continue;
      }

      problems.push({
        ...problem,
        file: filePath,
        line: lineNumberAt(content, link.index),
        kind: link.kind,
      });
    }

    return problems;
  }


  return { normalizePathForDisplay, isIgnored, collectMarkdownFiles, extractLinks, problemForTarget, checkFile };
}

module.exports = (ctx) => {
  const core = linkChecker(ctx.root);
  // Skill markdown is SKILL-17's: links resolve from the skill's folder, not a hook's copy.
  const files = core.collectMarkdownFiles(["."], DEFAULT_IGNORES).filter((file) => !/^plugins\/[^/]+\/(?:skills|hooks\/lib\/contracts)\//u.test(core.normalizePathForDisplay(file)));
  return files.flatMap((file) => core.checkFile(file)).map((p) => ({ file: core.normalizePathForDisplay(p.file), line: p.line, offending: p.raw, case: p.reason, values: { raw: p.raw, suggestion: p.suggestion } }));
};
module.exports.linkChecker = linkChecker;
module.exports.DEFAULT_IGNORES = DEFAULT_IGNORES;
