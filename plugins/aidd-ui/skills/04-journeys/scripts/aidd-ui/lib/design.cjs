// The pages of a design tool that show a component or a screen: read from the record alone, never from the network.
const { list } = require("./markdown.cjs");
const { placed, fm, problem, IMPLEMENTED_KINDS, INTEGER_VERSION } = require("./model.cjs");
const { versionProblem } = require("./code.cjs");
const { checkOf, WARNING } = require("./project.cjs");

const DESIGN_KEY = "design";
const VERSION_SUFFIX = /@([^@/]*)$/;
const PROTOCOLS = ["https:", "http:"];
const LINK_FORM = "https://<address>@<version>";

/** A link as `{address, version}`, its version null when absent; null when it is no web address. */
function parseDesign(value) {
  const suffix = VERSION_SUFFIX.exec(value);
  const address = suffix ? value.slice(0, suffix.index) : value;
  return URL.canParse(address) && PROTOCOLS.includes(new URL(address).protocol) ? { address, version: suffix ? suffix[1] : null } : null;
}

/** The pages of a record that can be opened, each with whether it shows an older version. */
const designsOf = (record) => list(fm(record)[DESIGN_KEY]).map(parseDesign).filter(Boolean).map((page) => ({ ...page, behind: isBehind(record, page) }));

const isBehind = (record, { version }) => [version, fm(record).version].every((each) => INTEGER_VERSION.test(each)) && Number(version) < Number(fm(record).version);

/** The records a design tool may show; the key on any other is R's. */
const linkable = (project) => placed(project).filter((record) => IMPLEMENTED_KINDS.includes(fm(record).kind));

function linkProblems(project) {
  return linkable(project).flatMap((record) =>
    list(fm(record)[DESIGN_KEY]).flatMap((value) => {
      const page = parseDesign(value);
      if (!page) return [problem(record, `${DESIGN_KEY} "${value}" must be ${LINK_FORM}`, `write the link as ${LINK_FORM}`, value)];
      const found = versionProblem(record, DESIGN_KEY, value, page);
      return found ? [problem(record, found.message, found.fix, found.excerpt)] : [];
    })
  );
}

/** Informs alone: the design tool follows the record when a person wants it to. */
function behindProblems(project) {
  return linkable(project).flatMap((record) =>
    designsOf(record)
      .filter(({ behind }) => behind)
      .map(({ address, version }) => ({ severity: WARNING, ...problem(record, `${DESIGN_KEY} "${address}" shows version ${version}, the record is at ${fm(record).version}`, "update the page, then set the link to its version", address) }))
  );
}

/** Every broken design link, in rule order. */
const check = checkOf({ D1: linkProblems, D2: behindProblems });

module.exports = { check, designsOf };
