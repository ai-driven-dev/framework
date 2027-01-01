# 01 - Assess

Judge one subject through one role.

## Input

The subject, an idea, a need, an Epic, a Story or any document, its sources, and `role: product|delivery|quality`.

## Process

1. Check the request.
   - No role, or another one: name the three roles and stop.
   - No subject: ask for it and stop.
   - Several items handed over together: judge them as one subject, each finding naming its item.
2. Read the evidence the role needs, the code only when the subject is software.
3. Apply the role's question and points in [assessment.md](../references/assessment.md).
4. Return the report it describes.

## Output

One report, each finding with its evidence.

## Rules

- Nothing found is a valid answer: return `verdict: ready` with the sources read and `findings: []`.
