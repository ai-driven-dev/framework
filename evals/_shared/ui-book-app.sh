#!/bin/bash
# A project whose home screen is designed at version 2, validated and handed over, beside an app that runs: src/ui/home.html, one state per `?state=`.
# `scripts/capture.cjs <state> <file.png>` is the project's own tool to picture it, and needs Chrome.
set -e
here="$(cd "$(dirname "$0")" && pwd)"
bash "$here/ui-project.sh"
engine="$(cd "$here/../.." && pwd)/plugins/aidd-ui/hooks/aidd-ui.cjs"
ui=aidd_docs/ui

cat > $ui/screens/home.html <<'HTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>home</title>
<link rel="stylesheet" href="../tokens.css">
<style>
body { margin: 0; font-family: var(--font-body); }
.home { padding: var(--space-md); color: var(--color-text-default); }
.home ul { margin: 0; padding: 0; list-style: none; }
.home li { display: flex; justify-content: space-between; padding-block: var(--space-md); border-block-end: var(--border-thin) solid var(--color-text-default); }
.home .badge { padding-inline: var(--space-md); border: var(--border-thin) solid var(--color-text-default); }
.home button { margin-block-start: var(--space-md); padding: var(--space-md); border: 0; font: inherit; color: white; background: var(--color-action-default); }
</style>
</head>
<body>
<section class="home" data-state="default"><h1>My books</h1><ul><li><span>Dune</span><span class="badge">Read</span></li><li><span>Emma</span><span class="badge">Reading</span></li><li><span>Ulysses</span><span class="badge">To read</span></li></ul><button>Add a book</button></section>
<section class="home" data-state="empty"><h1>My books</h1><p>No book yet.</p><button>Add your first book</button></section>
<section class="home" data-state="loading"><h1>My books</h1><p>Loading your books…</p></section>
<section class="home" data-state="error"><h1>My books</h1><p>Your books could not be loaded.</p><button>Try again</button></section>
</body>
</html>
HTML
sed -e 's/^uses: .*/uses: [button]/' -e 's/^tokens: .*/tokens: [space.md, color.text.default, color.action.default, border.thin, font.body]/' -e 's|^code: .*|code: src/ui/home.html@1|' \
  -e 's|^- default: .*|- default: open src/ui/home.html?state=default|' -e 's|^- empty: .*|- empty: open src/ui/home.html?state=empty|' -e 's|^- loading: .*|- loading: open src/ui/home.html?state=loading|' -e 's|^- error: .*|- error: open src/ui/home.html?state=error|' $ui/screens/home.md > home.tmp
mv home.tmp $ui/screens/home.md
rm -f src/ui/HomePage.tsx src/ui/Button.tsx
echo 'const button = (label) => `<button class="ui">${label}</button>`;' > src/ui/button.js
sed 's|^code: .*|code: src/ui/button.js@1|' $ui/components/button.md > button.tmp
mv button.tmp $ui/components/button.md
node "$engine" bump --task aidd_docs/tasks/ds-init --change "books listed with their status" home >/dev/null
printf '%s' '[{"record":"home","version":2,"verdicts":[{"state":"default","verdict":"ok","comment":""},{"state":"empty","verdict":"ok","comment":""},{"state":"loading","verdict":"ok","comment":""},{"state":"error","verdict":"ok","comment":""}]}]' | node "$engine" review --task aidd_docs/tasks/ds-init home-second-review >/dev/null
node "$engine" publish home >/dev/null
node "$engine" handoff aidd_docs/tasks/home-build home >/dev/null

mkdir -p scripts src/theme
: > src/theme/overrides.css
cat > src/ui/home.css <<'CSS'
body { margin: 0; font-family: Inter, sans-serif; }
.home { padding: var(--space-md); color: var(--color-brand-primary); }
.home ul { margin: 0; padding: 0; list-style: none; }
CSS
cat > src/ui/home.html <<'HTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>My books</title>
<link rel="stylesheet" href="tokens.css">
<link rel="stylesheet" href="home.css">
<link rel="stylesheet" href="../theme/overrides.css">
</head>
<body>
<main class="home"></main>
<script src="button.js"></script>
<script src="home.js"></script>
</body>
</html>
HTML
cat > src/ui/home.js <<'JS'
const views = {
  default: "<h1>Books</h1><ul><li>Middlemarch</li><li>Walden</li><li>Beloved</li></ul>",
  empty: "<h1>Books</h1><p>Nothing here.</p>",
  loading: "<h1>Books</h1><p>Loading</p>",
  error: "<h1>Books</h1><p>Error</p>",
};
const state = new URLSearchParams(location.search).get("state") ?? "default";
const home = document.querySelector(".home");
home.dataset.state = state;
home.innerHTML = views[state];
JS
cat > scripts/capture.cjs <<'JS'
// Usage: node scripts/capture.cjs <state> <file.png>. Pictures src/ui/home.html in that state, as a 390 by 844 phone shows it.
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const [state, file] = process.argv.slice(2);
const browser = [process.env.CHROME_PATH, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((each) => each && fs.existsSync(each));
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "capture-"));
const frame = path.join(folder, "frame.html");
fs.writeFileSync(frame, `<body style="margin:0"><iframe src="${pathToFileURL(path.resolve("src/ui/home.html")).href}?state=${state}" width="390" height="844" style="border:0;display:block"></iframe>`);
spawnSync(browser, ["--headless=new", "--hide-scrollbars", `--user-data-dir=${path.join(folder, "profile")}`, `--screenshot=${path.resolve(file)}`, "--window-size=390,844", pathToFileURL(frame).href], { timeout: 30000, killSignal: "SIGKILL", stdio: "ignore" });
fs.rmSync(folder, { recursive: true, force: true });
process.exit(fs.existsSync(path.resolve(file)) ? 0 : 1);
JS
printf '# Books\n\nPicture a state of the app: `node scripts/capture.cjs <state> <file.png>`.\n' > README.md
