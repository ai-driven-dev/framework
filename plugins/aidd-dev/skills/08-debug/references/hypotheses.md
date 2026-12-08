# Establish the cause

1. Trace the trigger to the first divergence in input, calls or state.
2. List the inspection tools available: MCP, CLI commands, logs, traces.
3. Ask why from the symptom, three to five levels, as a numbered list.
4. List three to five hypotheses with a confidence score from 1 to 10 each.
5. Rank them by code, logs, traces and reproduction evidence.
6. Draw the call path per `mermaid-conventions.md` when it separates leads.
7. Run the smallest check that distinguishes the leading causes.
   - Connects cause to symptom: confirm the cause and record the evidence.
   - Contradicts a lead: refute it and record the evidence.
   - Cannot run: record the missing prerequisite and untested lead.
