# Review

| Topic | Rule |
| --- | --- |
| who writes it | the engine, from the showcase's copy. Never by hand |
| `id` | what the round reviewed, then `-review`: `screens-review`. Never a record's id, never a date |
| a chat answer as a copy | `[{"record": "<id>", "version": <n>, "verdicts": [{"state": "<state>", "verdict": "ok" or "revise", "comment": "<what to change>"}]}]` |
| brand, system | one state, `default` |
| coded screen | its `code` link names its own version |
| `system` history rows | `1.0.0` marks a publication, `1` a content version. Both stay. Never ask the user about them |
| capture | `screens/<id>.<state>@<version>.png`, a PNG beside the record |
