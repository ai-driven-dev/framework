#!/bin/bash
# The shared project, plus a words helper that lives in another module, and a branch whose last commit splits words again.
set -e
bash "$(dirname "$0")/../../_shared/slug-project.sh"
mkdir -p src/format
cat > src/format/text.js <<'J'
"use strict";
/** The words of a text, split on whitespace. */
function words(text) {
  return text.trim().split(/\s+/).filter(Boolean);
}
module.exports = { words };
J
cat > src/format/title.js <<'J'
"use strict";
const { words } = require("./text.js");
/** Each word capitalised, joined by a space. */
function title(text) {
  return words(text).map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
}
module.exports = { title };
J
git add -A && git commit -q -m "feat: title helper" && git push -q origin main
git checkout -q -b feat/initials
cat > src/initials.js <<'J'
"use strict";
/** The first letter of each word, uppercased. */
function initials(text) {
  return text.trim().split(/\s+/).filter(Boolean).map((word) => word[0].toUpperCase()).join("");
}
module.exports = { initials };
J
git add -A && git commit -q -m "feat: initials helper"
