# Hermes Agent

Runs through the gateway, which must be running. [Scheduled tasks](https://hermes-agent.nousresearch.com/docs/user-guide/features/cron)

Every value in angle brackets comes from the configured task. Never invent one.

```sh
hermes cron create '<when>' "$(cat <prompt-file>)" \
  --name '<name>' --timezone '<timezone>' --workdir '<workspace>' \
  --skill '<first-skill>' --skill '<next-skill>' --deliver '<target>'
```

## Trial, once approved

1. In the target profile, resolve each skill name with `hermes skills list`. Repeat `--skill` in load order.
2. Create the job with a future ISO timestamp, UTC offset included, as `<when>`, and add `--paused`.
3. Check the new job is one-shot.
4. Start it once: `hermes cron resume <trial-id> --run-now`.
5. Follow `hermes cron runs <trial-id>` to completion and check the saved output against the criteria.

## Activation, once approved

1. Create the job again with the recurring cron as `<when>`, and the same tested prompt, skills, workspace and delivery.
2. Verify its job ID and next run with `hermes cron list --all`.

A run that should skip delivery returns only `[SILENT]`.
