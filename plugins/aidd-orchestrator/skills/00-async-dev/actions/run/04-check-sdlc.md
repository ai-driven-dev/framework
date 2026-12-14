# 04 -- Check SDLC

Discovers an active SDLC orchestration capability in the runtime before delegation.

## Input
- none (reads runtime skill catalog)

## Output
```json
{
  "sdlc_available": true,
  "discovered_skill": "<runtime-resolved skill name>",
  "match_signal": "description"
}
```


## Process

1. List loaded skills via the runtime catalog (the same list that powers `Skill` tool dispatch).
2. Search for a skill whose `description` says it delivers a request into a draft pull request. Match by description, not by hardcoded name.
3. Apply tie-breakers if multiple candidates exist: prefer the one whose description names no narrower scope than a feature, such as a bug or a small change, then the shortest name, then the first encountered. Record the chosen skill name in `discovered_skill`.
4. If no candidate matches, post a comment on the issue explaining that an SDLC orchestration skill must be loaded, release the lock by removing `config.labels.working` and re-adding `config.labels.to_implement`, and abort the cycle with a non-zero exit so the run is marked failed.

## Test

In a sandbox where no skill delivering into a draft pull request is loaded, running this action posts the missing-capability comment, swaps `claude/working` back to `to-implement`, and exits non-zero. With at least one such skill loaded, it returns `sdlc_available = true` and the chosen skill name without side effects.
