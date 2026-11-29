# Claude Code

| Surface | Create | Constraints | Inspect | Source |
| --- | --- | --- | --- | --- |
| Cloud | `/schedule` with the prompt, repositories, connectors and time | hourly or slower; presets use local time; bare cron uses UTC unless prefixed with `CRON_TZ=` | `/schedule list` | [Cloud scheduled tasks](https://code.claude.com/docs/en/routines) |
| Local project | Desktop → Scheduled → New task, for a recurring prompt in a local folder | the app stays open and the machine awake | Desktop → Scheduled | [Desktop tasks](https://code.claude.com/docs/en/desktop-scheduled-tasks) |
| Current session | `/loop 5m <prompt>` | repeats only while the session is open | the session | [Session scheduling](https://code.claude.com/docs/en/scheduled-tasks) |
