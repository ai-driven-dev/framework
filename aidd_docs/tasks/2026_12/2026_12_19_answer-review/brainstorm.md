# Answer review

For a developer whose pull request got a review: the flow brings it back to ready for another review, without them working each thread by hand.

## Clear

- One run makes one pass over the pull request as it stands; comments that arrive later are taken by the next run.
- The input is the whole pull request: unresolved review threads, general comments, a red CI the pull request causes, and a conflict with the base branch.
- Humans and bots go through the same triage, bots with more caution.
- Comments on one defect are grouped into one fix, and blockers come first.
- Each thread ends fixed (the reply cites the commit), answered (an explanation with evidence, no code change) or asked (a product decision, a contradiction or a withheld action).
- Out-of-scope feedback gets a follow-up issue proposed, and no fix.
- A large change goes through a plan; a small one goes straight to the executor.
- Before pushing, the pass loops on the flow's own checks: fix, assert, review, repair, with the runtime's cap.
- Only new commits, one per defect, and plain pushes; never a force-push.
- A conflict is resolved by merging the base into the branch, pausing only when the conflict needs a decision.
- A red CI the pull request did not cause, such as the base or a flaky test, is reported, never fixed.
- Interactive by default with a pause on the triage; `--auto` runs without pausing.
- The flow replies on threads and the reviewer resolves them; the flow never merges.
- Done when every thread has a reply, the fixes are pushed, the CI is green or its foreign failure reported, no conflict is left, a summary is posted and a review is requested again.

## Assumed

- Replies go through `/aidd-vcs:06-answer-comments`, the conflict through `/aidd-vcs:05-resolve-conflict`, follow-ups through `/aidd-vcs:04-issue-create`, and fixes through the executor and `/aidd-dev:03-assert`, since these skills already exist.
- The flow is built with flow-generate in the shape of SDLC and Fix Bug, gets its eval case, is run on Qwen, Haiku and Luna, then joins GUIDES, as #1508 lays out.
- The name stays "Answer review", as in #1508.

## Open

- Triggering it automatically on a CI event is outside this flow; it may become a Setup flow later.
