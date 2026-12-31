// The flags and usage line of each engine command, read by its argument parser and by `help`.
const ROOT_FLAG = "--root";
const FORCE_FLAG = "--force";
const TASK_FLAG = "--task";
const CHANGE_FLAG = "--change";
const BREAKING_FLAG = "--breaking";
const CREATED_FLAG = "--created";
const REMOVED_FLAG = "--removed";
const LANG_FLAG = "--lang";
const TIMEOUT_FLAG = "--timeout";
const ONLY_FLAG = "--only";

const VALIDATE_USAGE = `node aidd-ui.cjs validate [${ONLY_FLAG} <folder>,…] [project-root]`;
const TOKENS_USAGE = "node aidd-ui.cjs tokens [project-root]";
const IMPACT_USAGE = `node aidd-ui.cjs impact <id or token>… [${ROOT_FLAG} <dir>]`;
const EXTRACT_USAGE = `node aidd-ui.cjs extract [${FORCE_FLAG}] [${ROOT_FLAG} <dir>]`;
const BUMP_USAGE = `node aidd-ui.cjs bump ${TASK_FLAG} <aidd_docs/tasks/…> (${CHANGE_FLAG} "<text>" [${BREAKING_FLAG}] | ${CREATED_FLAG} | ${REMOVED_FLAG}) <token or id>… [${ROOT_FLAG} <dir>]`;
const PUBLISH_USAGE = `node aidd-ui.cjs publish ([${BREAKING_FLAG}] | <id>…) [${ROOT_FLAG} <dir>]`;
const KEEP_USAGE = `node aidd-ui.cjs keep <set> <variant> [${ROOT_FLAG} <dir>]`;
const REVIEW_USAGE = `node aidd-ui.cjs review ${TASK_FLAG} <aidd_docs/tasks/…> <review id> [${ROOT_FLAG} <dir>] < <the showcase's copy>`;
const LOOK_USAGE = `node aidd-ui.cjs look <page.html>… [${TIMEOUT_FLAG} <seconds>] [${ROOT_FLAG} <dir>]`;
const COMPARE_USAGE = `node aidd-ui.cjs compare [${TIMEOUT_FLAG} <seconds>] [${ROOT_FLAG} <dir>]`;
const HANDOFF_USAGE = `node aidd-ui.cjs handoff <folder> <screen>… [${ROOT_FLAG} <dir>]`;
const SHOWCASE_USAGE = `node aidd-ui.cjs showcase [${LANG_FLAG} <code>] [${ROOT_FLAG} <dir>]`;
const HELP_USAGE = "node aidd-ui.cjs help [<command>]";

module.exports = {
  ROOT_FLAG,
  FORCE_FLAG,
  TASK_FLAG,
  CHANGE_FLAG,
  BREAKING_FLAG,
  CREATED_FLAG,
  REMOVED_FLAG,
  LANG_FLAG,
  TIMEOUT_FLAG,
  ONLY_FLAG,
  VALIDATE_USAGE,
  TOKENS_USAGE,
  IMPACT_USAGE,
  EXTRACT_USAGE,
  BUMP_USAGE,
  PUBLISH_USAGE,
  KEEP_USAGE,
  REVIEW_USAGE,
  LOOK_USAGE,
  COMPARE_USAGE,
  HANDOFF_USAGE,
  SHOWCASE_USAGE,
  HELP_USAGE,
};
