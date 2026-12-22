// Screenshots of the design's own pages, for the assistant to look at before a person does: one per page and width.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { Refusal } = require("./project.cjs");

const PHONE_WIDTH = 390;
const DESKTOP_WIDTH = 1280;
const WIDTHS = [PHONE_WIDTH, DESKTOP_WIDTH];
const HEIGHT = 1600;
const DEFAULT_TIMEOUT_SECONDS = 30;
const MS_PER_SECOND = 1000;
const BROWSER_ENV = "CHROME_PATH";
const APPS = ["Google Chrome", "Chromium", "Microsoft Edge"].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`);
const NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "chrome.exe", "msedge.exe"];
const NO_BROWSER = "ask the person to open the page and say what looks wrong";

/** The browser `CHROME_PATH` names, else the first of Chrome, Chromium or Edge found on the machine. */
function browserOf(env = process.env) {
  const named = env[BROWSER_ENV];
  if (named) {
    if (fs.existsSync(named)) return named;
    throw new Refusal(`no browser at ${BROWSER_ENV} "${named}": ${NO_BROWSER}`);
  }
  const onPath = (env.PATH ?? "").split(path.delimiter).filter(Boolean).flatMap((dir) => NAMES.map((name) => path.join(dir, name)));
  const found = [...APPS, ...onPath].find((file) => fs.existsSync(file));
  if (!found) throw new Refusal(`no browser found: ${NO_BROWSER}`);
  return found;
}

/** Captures each page at each width, in turn, into a folder under the system's temp folder. A capture not given in time is `failed`. */
function look(root, pages, { timeout = DEFAULT_TIMEOUT_SECONDS } = {}) {
  const base = fs.realpathSync(root);
  const files = pages.map((page) => {
    const file = path.resolve(base, page);
    const inside = file.startsWith(base + path.sep) && file.endsWith(".html") && fs.existsSync(file);
    if (!inside) throw new Refusal(`"${page}" is no HTML page inside the project`);
    return { page, file };
  });
  const browser = browserOf();
  const folder = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "aidd-ui-look-"));
  const captures = [];
  const failed = [];
  for (const [at, { page, file }] of files.entries()) {
    for (const width of WIDTHS) {
      const shot = path.join(folder, `${at + 1}-${path.basename(file, ".html")}-${width}.png`);
      // one at a time, and killed when late: a browser left running slows the whole machine
      spawnSync(browser, ["--headless=new", "--hide-scrollbars", `--screenshot=${shot}`, `--window-size=${width},${HEIGHT}`, `file://${file}`], { timeout: timeout * MS_PER_SECOND, killSignal: "SIGKILL", stdio: "ignore" });
      if (fs.existsSync(shot)) captures.push({ page, width, file: shot });
      else failed.push({ page, width });
    }
  }
  return { captures, failed };
}

module.exports = { look };
