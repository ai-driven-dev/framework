// The pages of a design tool that show a component or a screen: read from the record alone, never from the network.
const { placed, fm, problem, IMPLEMENTED_KINDS, INTEGER_VERSION } = require("./model.cjs");
const { versionProblem } = require("./code.cjs");
const { checkOf, WARNING } = require("./project.cjs");

const DESIGN_KEY = "design";
const VERSION_SUFFIX = /@([^@/]*)$/;
const PROTOCOLS = ["https:", "http:"];
const LINK_FORM = "https://<address>@<version>";

/** A link as `{address, version}`, its version null when absent; null when it is no web address. */
function parseDesign(value) {
  if (typeof value !== "string") return null;
  const suffix = VERSION_SUFFIX.exec(value);
  const address = suffix ? value.slice(0, suffix.index) : value;
  return URL.canParse(address) && PROTOCOLS.includes(new URL(address).protocol) ? { address, version: suffix ? suffix[1] : null } : null;
}

const isBehind = (record, { version }) => [version, fm(record).version].every((each) => INTEGER_VERSION.test(each)) && Number(version) < Number(fm(record).version);

/** The page of a record that can be opened, with whether it shows an older version; null when it has none. */
function designOf(record) {
  const page = parseDesign(fm(record)[DESIGN_KEY]);
  return page && { ...page, behind: isBehind(record, page) };
}

/** The records naming a page; the key on any but a component or a screen is R's. */
const linked = (project) => placed(project).filter((record) => IMPLEMENTED_KINDS.includes(fm(record).kind) && DESIGN_KEY in fm(record));

function linkProblems(project) {
  return linked(project).flatMap((record) => {
    const value = fm(record)[DESIGN_KEY];
    const page = parseDesign(value);
    if (!page) return [problem(record, `${DESIGN_KEY} "${value}" must be ${LINK_FORM}`, `write the link as ${LINK_FORM}`, `${value}`)];
    const found = versionProblem(record, DESIGN_KEY, value, page);
    return found ? [problem(record, found.message, found.fix, found.excerpt)] : [];
  });
}

/** Informs alone: the design tool follows the record when a person wants it to. */
function behindProblems(project) {
  return linked(project).filter((record) => designOf(record)?.behind).map((record) => {
    const { address, version } = designOf(record);
    return { severity: WARNING, ...problem(record, `${DESIGN_KEY} "${address}" shows version ${version}, the record is at ${fm(record).version}`, "update the page, then set the link to its version", address) };
  });
}

/** Every broken design link, in rule order. */
const check = checkOf({ D1: linkProblems, D2: behindProblems });

module.exports = { check, designOf };
