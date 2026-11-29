# GitHub Copilot

| Surface | Create | Constraints | Inspect | Source |
| --- | --- | --- | --- | --- |
| Interactive CLI | `/every INTERVAL PROMPT` repeats, `/after DELAY PROMPT` runs once | the creating session stays open | either command without arguments | [CLI schedules](https://docs.github.com/en/copilot/how-tos/copilot-cli/automate-copilot-cli/schedule-prompts) |
| Cloud | Agents → Automations, with the schedule, prompt and tools | an eligible private or internal repository | Agents → Automations | [Cloud automations](https://docs.github.com/en/copilot/how-tos/use-copilot-agents/cloud-agent/create-automations) |
| VS Code | `/automate` in the Agents window | local schedules need an awake machine and an available agent; custom cron needs a local Agent Host | the Agents window | [VS Code automations](https://code.visualstudio.com/docs/agents/run/automations) |
