"use strict";
// The hook config shapes the command hosts document. Each format finds the entries the writer owns,
// strips them, adds the new one and says when nothing is left, so a host's other entries stay as they are.
const { isObject } = require("./lib/request-fields.cjs");

const CONFIG_VERSION = 1;

const commandHandler = (hook) => ({ type: "command", command: hook.command, timeout: hook.timeout, ...hook.nativeOptions });
const withMatcher = (hook) => (hook.matcher === undefined ? {} : { matcher: hook.matcher });
const isEventMap = (hooks, isItem) => hooks === undefined
  || (isObject(hooks) && Object.values(hooks).every((items) => Array.isArray(items) && items.every(isItem)));

// Drops what `without` takes out of every event list; a list, or the map, only once emptied here.
function stripEvents(doc, without) {
  if (!doc.hooks) return;
  let emptied = false;
  for (const [event, items] of Object.entries(doc.hooks)) {
    const kept = items.map(without).filter(Boolean);
    if (kept.length) doc.hooks[event] = kept;
    else if (items.length) {
      delete doc.hooks[event];
      emptied = true;
    }
  }
  if (emptied && !Object.keys(doc.hooks).length) delete doc.hooks;
}

// Claude and Codex: each event lists groups, each group an optional matcher and its handlers.
const GROUPED = {
  isValid: (doc) => isObject(doc) && isEventMap(doc.hooks, (group) => isObject(group) && Array.isArray(group.hooks)),
  owned: (doc, ours) => Object.entries(doc.hooks ?? {}).flatMap(([event, groups]) => groups
    .map((group) => ({ event, matcher: group.matcher, hooks: group.hooks.filter(ours.owns) }))
    .filter((group) => group.hooks.length)),
  strip: (doc, ours) => stripEvents(doc, (group) => {
    if (!group.hooks.some(ours.owns)) return group;
    const kept = group.hooks.filter((handler) => !ours.owns(handler));
    return kept.length ? { ...group, hooks: kept } : null;
  }),
  add(doc, hook) {
    doc.hooks ??= {};
    (doc.hooks[hook.event] ??= []).push({ ...withMatcher(hook), hooks: [commandHandler(hook)] });
  },
  isEmpty: (doc) => !Object.keys(doc).length,
};

// Cursor: each event lists its handlers directly, under a versioned file.
const FLAT = {
  isValid: (doc) => isObject(doc) && isEventMap(doc.hooks, isObject),
  owned: (doc, ours) => Object.entries(doc.hooks ?? {}).flatMap(([event, handlers]) => handlers
    .filter(ours.owns).map((handler) => ({ event, handler }))),
  strip: (doc, ours) => stripEvents(doc, (handler) => (ours.owns(handler) ? null : handler)),
  add(doc, hook) {
    doc.version ??= CONFIG_VERSION;
    doc.hooks ??= {};
    (doc.hooks[hook.event] ??= []).push({ command: hook.command, timeout: hook.timeout, ...withMatcher(hook), ...hook.nativeOptions });
  },
  isEmpty: (doc) => Object.keys(doc).every((key) => key === "version"),
};

// Antigravity: one top-level key per hook; only a tool event wraps its handlers in a matcher group.
const KEYED = {
  isValid: (doc) => isObject(doc) && Object.values(doc).every(isObject),
  owned: (doc, ours) => (doc[ours.name] === undefined ? [] : [doc[ours.name]]),
  strip: (doc, ours) => { delete doc[ours.name]; },
  add(doc, hook) {
    const handler = commandHandler(hook);
    doc[hook.name] = { [hook.event]: hook.takesMatcher ? [{ ...withMatcher(hook), hooks: [handler] }] : [handler] };
  },
  isEmpty: (doc) => !Object.keys(doc).length,
};

// Copilot and Kiro: the whole file belongs to the hook it is named after.
const whole = (build) => ({
  isValid: isObject,
  owned: (doc) => (Object.keys(doc).length ? [doc] : []),
  strip: (doc) => { for (const key of Object.keys(doc)) delete doc[key]; },
  add(doc, hook) { Object.assign(doc, build(hook)); },
  isEmpty: (doc) => !Object.keys(doc).length,
});
const COPILOT = whole((hook) => ({
  version: CONFIG_VERSION,
  hooks: { [hook.event]: [{ type: "command", bash: hook.command, cwd: ".", timeoutSec: hook.timeout, ...hook.nativeOptions }] },
}));
const KIRO = whole((hook) => ({
  version: "v1",
  hooks: [{ name: hook.name, trigger: hook.event, ...withMatcher(hook), action: { type: "command", command: hook.command }, timeout: hook.timeout, ...hook.nativeOptions }],
}));

module.exports = { GROUPED, FLAT, KEYED, COPILOT, KIRO };
