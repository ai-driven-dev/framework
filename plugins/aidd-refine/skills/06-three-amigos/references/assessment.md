# Assessment

## Roles

| Role | Question | Inspect |
| --- | --- | --- |
| product | Is it worth it, and for whom? | outcome, audience, value, scope, evidence of the need, product assumptions |
| delivery | Can it be done, and with what? | feasibility, means, people, cost, dependencies, constraints, unknowns; for software also interfaces and operability |
| quality | How will anyone know it worked? | observable success, edge cases, ways to fail, what nobody can verify; for software also states and acceptance criteria |

Leave priority, solution, scope, estimate and acceptance to the user.

## Report

Return `target`, `snapshot`, `role`, `verdict`, `sources`, `findings`, and `questions`.

| Verdict | Condition |
| --- | --- |
| `ready` | no unresolved blocking or material finding |
| `revise` | supported amendments can resolve the findings |
| `blocked` | missing evidence or a decision prevents assessment or revision |

- A finding has a stable id, an impact (`blocking`, `material` or `minor`), one claim, a source pointer, and the shortest decisive excerpt or direct observation.
- Add a proposed amendment only when the evidence entails it.
- A question names its finding id, the missing decision or evidence, and what the answer unlocks.
