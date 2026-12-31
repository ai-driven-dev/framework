# Tests: {{scope}}

{{One sentence: what was written, and what needs the user.}}

## {{heading: Bugs found}}

- `{{file:line}}`: expected {{expected}} from {{source}}, got {{actual}}

## {{heading: Looks wrong}}

- `{{file:line}}`: {{pinned behavior}}

## {{heading: Not tested}}

- {{behavior}}: {{why, in plain words: you dropped it, or it depends on something a test cannot replace}}

## {{heading: Tests}}

| Behavior | Test | Kind | Source | Proof |
| --- | --- | --- | --- | --- |
| {{behavior}} | `{{path}}` | {{kind}} | {{source, or `characterization`}} | {{the break that made it fail, `red`, `bug`, `waiting for the code`, or `unproven` and why}} |

- Run: `{{command}}`, {{passed}} passed, {{failed}} failed

> Fill every `{{...}}`, write all of it in the user's language, omit a section with nothing to hold, and delete this line.
