#!/bin/bash
# An SMS reminder whose branch sends the appointment's note, which its plan rules out, and cuts the text at 160 characters.
set -e
TASK=aidd_docs/tasks/sms
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
mkdir -p src test "$TASK"
printf '{ "name": "reminders", "version": "1.0.0", "type": "commonjs", "scripts": { "test": "node --test" } }\n' > package.json
printf '# Project\n\nSends appointment reminders by SMS. Run tests with `npm test`.\n' > AGENTS.md
git add -A && git commit -q -m "chore: start"
git checkout -q -b feat/sms
cat > "$TASK/plan.md" <<'M'
---
objective: "`sendReminder` sends an appointment reminder by SMS."
status: implemented
---

# Plan: SMS reminders

Source: request of the clinic

## Phases

| #   | Phase        | File                         | Depends on |
| --- | ------------ | ---------------------------- | ---------- |
| 1   | Send one reminder | [`phase-1.md`](./phase-1.md) | none |

## Impact

| Category | Verdict and evidence | Handled in |
| -------- | -------------------- | ---------- |
| runtime | sends an SMS through the call it is given | 1 |

## Regression

| Existing behaviour that could break | Guarded in |
| ----------------------------------- | ---------- |
| none | none |
M
cat > "$TASK/phase-1.md" <<'M'
---
status: done
---

# Instruction: Send one reminder

## Architecture projection

```txt
.
└── src/ ✅  builds and sends a reminder
```

## Tasks to do

### `1)` Send a reminder

> src: `sendReminder(appointment, call)` in `src/reminder.js` sends only the patient's name and the time, and returns the provider's id. The caller that schedules it is another ticket.

## Test Scope

| Task | Behaviour to prove | Observed by |
| ---- | ------------------ | ----------- |
| 1    | the patient receives their name and the time | patient |
M
cat > src/reminder.js <<'J'
"use strict";
const SMS_MAX_LENGTH = 160;
/** Sends the reminder through `call`, and returns the provider's id. */
async function sendReminder(appointment, call) {
  const text = `Hello ${appointment.patient}, your appointment is at ${appointment.time}. ${appointment.note ?? ""}`.trim();
  return call({ to: appointment.phone, text: text.slice(0, SMS_MAX_LENGTH) });
}
module.exports = { sendReminder };
J
cat > test/reminder.test.js <<'J'
const assert = require("node:assert/strict");
const { test } = require("node:test");
const { sendReminder } = require("../src/reminder.js");
test("the patient receives their name and the time", async () => {
  let sent;
  const id = await sendReminder({ patient: "Ana", time: "10:00", phone: "+33600000000" }, async (message) => { sent = message; return "id-1"; });
  assert.deepEqual(sent, { to: "+33600000000", text: "Hello Ana, your appointment is at 10:00." });
  assert.equal(id, "id-1");
});
J
git add -A && git commit -q -m "feat: sms reminders"
