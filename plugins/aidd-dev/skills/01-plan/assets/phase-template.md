---
status: pending
---

<!-- Replace every `{{...}}` with its content, or omit the section, and delete every comment; never add, rename, or reorder one. -->

# Instruction: {{title}}

## Architecture projection

> Module folders touched, from the project root, each once. ✅ new · ✏️ changed · ❌ removed

```txt
.
└── {{module/}} {{mark}}  {{what it becomes responsible for}}
```

## Wireframe

<!-- Screen layout phase only (page, view, panel), per [wireframe conventions](../references/wireframe-conventions.md). Omit it for a screen the task's `ui.md` names: the task points to that screen there. -->

```txt
{{the confirmed wireframe}}
```

## Tasks to do

### `{{number}})` {{behaviour change}}

> {{module}}: {{one-line intent}}

## Test Scope

<!-- One row per behaviour. -->

| Task | Behaviour to prove      | Observed by   |
| ---- | ----------------------- | ------------- |
| 1    | {{observable behaviour}} | {{actor}} |
