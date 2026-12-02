# Establish the cause

1. Trace the trigger to the first divergence in input, calls or state.
2. Ask why it can occur until the explanation is testable.
3. Rank plausible causes by code, logs, traces and reproduction evidence.
4. Compare three to five leads when the ambiguity warrants it.
5. Draw the call path per `mermaid-conventions.md` when it separates leads.
6. Run the smallest check that distinguishes the leading causes.
   - Connects cause to symptom: confirm the cause and record the evidence.
   - Contradicts a lead: refute it and record the evidence.
   - Cannot run: record the missing prerequisite and untested lead.
