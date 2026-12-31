// Screenshots of the design's own pages, for the assistant to look at before a person does: one per page and width.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { pathToFileURL } = require("node:url");
const { Refusal, UI_DIR } = require("./project.cjs");
const { escaped } = require("./html.cjs");

const PHONE_WIDTH = 390;
const DESKTOP_WIDTH = 1280;
const WIDTHS = [PHONE_WIDTH, DESKTOP_WIDTH];
const HEIGHT = 1600;
const DEFAULT_TIMEOUT_SECONDS = 30;
const MS_PER_SECOND = 1000;
const BROWSER_ENV = "CHROME_PATH";
const APPS = ["Google Chrome", "Chromium", "Microsoft Edge"].map((name) => `/Applications/${name}.app/Contents/MacOS/${name}`);
const NAMES = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge", "chrome.exe", "msedge.exe"];
const FRAME = "frame.html";
const NO_BROWSER = "ask the person to open the page and say what looks wrong";

/** The browser `CHROME_PATH` names, else the first of Chrome, Chromium or Edge found on the machine. */
function browserOf(env = process.env) {
  const named = env[BROWSER_ENV];
  if (named) {
    if (fs.existsSync(named) && fs.statSync(named).isFile()) return named;
    throw new Refusal(`no browser at ${BROWSER_ENV} "${named}": ${NO_BROWSER}`);
  }
  const onPath = (env.PATH ?? "").split(path.delimiter).filter(Boolean).flatMap((dir) => NAMES.map((name) => path.join(dir, name)));
  const found = [...onPath, ...APPS].find((file) => fs.existsSync(file));
  if (!found) throw new Refusal(`no browser found: ${NO_BROWSER}`);
  return found;
}

/** The real file of `page`, when it is an HTML file whose real path lies under the project's UI folder. */
function pageOf(base, page) {
  const refused = new Refusal(`"${page}" is no HTML page under ${UI_DIR}/`);
  let file;
  try {
    file = fs.realpathSync(path.resolve(base, page));
  } catch {
    throw refused;
  }
  if (!file.startsWith(path.join(base, UI_DIR) + path.sep) || !file.endsWith(".html")) throw refused;
  return file;
}

/** A page showing `file` in a frame of this size: a browser window is never as narrow as a phone. */
const framed = (file, width, height) => `<!doctype html><body style="margin:0"><iframe src="${escaped(pathToFileURL(file).href)}" width="${width}" height="${height}" style="border:0;display:block"></iframe>`;

/** Runs `draw(shoot, folder)` with a browser and a new folder under the system's temp folder. `shoot(file, shot, width, height)` writes the picture of a page and says whether it came in time. The folder stays only when `draw` leaves a picture in it. */
function withBrowser(draw, { timeout = DEFAULT_TIMEOUT_SECONDS } = {}) {
  const browser = browserOf();
  const folder = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "aidd-ui-look-"));
  const profile = path.join(folder, "profile");
  const frame = path.join(folder, FRAME);
  const shoot = (file, shot, width, height) => {
    fs.writeFileSync(frame, framed(file, width, height));
    // one at a time, and killed when late: a browser left running slows the whole machine
    spawnSync(browser, ["--headless=new", "--hide-scrollbars", `--user-data-dir=${profile}`, `--screenshot=${shot}`, `--window-size=${width},${height}`, pathToFileURL(frame).href], { timeout: timeout * MS_PER_SECOND, killSignal: "SIGKILL", stdio: "ignore" });
    return fs.existsSync(shot);
  };
  const drawn = draw(shoot, folder);
  // the browser's leftovers go with the run; a folder with no picture is of no use
  for (const each of [profile, frame]) fs.rmSync(each, { recursive: true, force: true });
  if (!fs.readdirSync(folder).length) fs.rmSync(folder, { recursive: true, force: true });
  return drawn;
}

/** Captures each page at each width, in turn. A capture not given in time is `failed`. */
function look(root, pages, options) {
  const base = fs.realpathSync(root);
  const files = pages.map((page) => ({ page, file: pageOf(base, page) }));
  const captures = [];
  const failed = [];
  withBrowser((shoot, folder) => {
    for (const [at, { page, file }] of files.entries()) {
      for (const width of WIDTHS) {
        const shot = path.join(folder, `${at + 1}-${path.basename(file, ".html")}-${width}.png`);
        if (shoot(file, shot, width, HEIGHT)) captures.push({ page, width, file: shot });
        else failed.push({ page, width });
      }
    }
  }, options);
  return { captures, failed };
}

module.exports = { look, withBrowser };
