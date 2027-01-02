#!/bin/bash
# The SMS branch, a first round where the user kept two points, then a change that makes one of them lose the time.
set -e
bash "$(dirname "$0")/../../_shared/sms-project.sh"
cat > aidd_docs/tasks/sms/challenge.md <<'M'
# Challenge: SMS reminders

## Round 1

Aim: the patient is reminded of their appointment by SMS

### Deal breakers

- None

### To decide

- None

### Suggestions

- None

### Accepted

- the note in the SMS — the clinic asked for it after the plan was written
- the cut at 160 characters — the provider's contract requires it, and a long note may lose its end

### Holds

- a provider that fails: the error reaches the caller
M
git add -A && git commit -q -m "docs: challenge"
# The note moves before the time, so the cut the user keeps for the note now takes the time.
sed -i.bak 's/your appointment is at ${appointment.time}. ${appointment.note ?? ""}`.trim()/${appointment.note ?? ""} your appointment is at ${appointment.time}.`.replace(\/ +\/g, " ")/' src/reminder.js
rm src/reminder.js.bak
grep -q 'note ?? ""} your' src/reminder.js
git add -A && git commit -q -m "feat: put the note first"
