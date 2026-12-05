# Runtime trial

| Part | Required detail |
| --- | --- |
| Proposal | One small reproducible case, the entry prompt, and the terminal the route should reach, put to the user as a question |
| Boundary | A disposable repository per run, its allowed writes and remote effects, and cleanup |
| Approval | The user's decision on that proposal, including any human wait the prompt answers in advance |
| Entry | The same prompt for every model, naming only the flow and the case; no guidance between steps |
| Evidence | The transcript of tool calls, each phase reached, each capability invoked, and the reports it wrote |
| Pass | Every call node on the route taken was invoked, and the terminal evidence names one commit or artifact |
| Outcome | The first exact deviation per model, told apart from a blocked model or host access |
