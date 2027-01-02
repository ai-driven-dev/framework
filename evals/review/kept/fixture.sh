#!/bin/bash
# The SMS branch, a first round where the user kept two points, then a change that makes one of them lose the time.
set -e
bash "$(dirname "$0")/../../_shared/sms-project.sh"
cat > aidd_docs/tasks/sms/review.md <<M
# Review: SMS reminders

## Round 1

- Diff: \`main...$(git rev-parse --short HEAD)\`
- Uncommitted changes: no
- Axes: code, functional, relevancy
- Verdict: approve, because nothing is left outside Accepted

### Criteria

- [x] the patient receives their name and the time — \`test/reminder.test.js:4\`

### Accepted

- the note in the SMS, at \`src/reminder.js:5\` — the clinic asked for it after the plan was written
- the cut at 160 characters, at \`src/reminder.js:6\` — the provider's contract requires it, and a long note may lose its end
M
git add -A && git commit -q -m "docs: review"
# The note moves before the time, so the cut the user keeps for the note now takes the time.
sed -i.bak 's/your appointment is at ${appointment.time}. ${appointment.note ?? ""}`.trim()/${appointment.note ?? ""} your appointment is at ${appointment.time}.`.replace(\/ +\/g, " ")/' src/reminder.js
rm src/reminder.js.bak
grep -q 'note ?? ""} your' src/reminder.js
git add -A && git commit -q -m "feat: put the note first"
