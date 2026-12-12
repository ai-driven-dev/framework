# Debug: {{bug title}}

## Round {{round number}}

### Symptom and reproduction

- Source: {{issue reference or report}}
- Expected: {{expected behavior}}
- Observed: {{observed behavior}}
- Reproduction: {{smallest trigger, environment and relevant evidence, or the reproduction limit}}

### Hypotheses and observations

- Tools: {{available MCP, CLI commands, logs, traces}}
- Whys:
  1. {{why the symptom occurs}}
  2. {{why that occurs, three to five levels}}

| Hypothesis | Confidence (1-10) | Discriminating check | Evidence | Status |
| --- | --- | --- | --- | --- |
| {{candidate cause}} | {{score}} | {{command or observation}} | {{decisive result or missing input}} | {{confirmed, refuted or untested}} |

### Additional investigation

{{new leads, probe evidence and cleanup}}

### Conclusion

- Status: {{confirmed or blocked}}
- Cause or blocker: {{evidence-backed cause or the missing prerequisite}}
- Handoff: {{next action and evidence needed to resume or check a correction}}

<!-- Fill all slots and remove this comment. Append a round when an existing diagnosis is reopened. Omit Additional investigation when unused. -->
