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

<!-- Screen layout phase only (page, view, panel), per [wireframe conventions](../references/wireframe-conventions.md). -->

```txt
{{the confirmed wireframe}}
```

## Tasks to do

### `{{number}})` {{behaviour change}}

> {{module}}: {{one-line intent}}

## Test Scope

<!-- One row per behaviour, known failure triggers included; the actor is a user role, browser journey, or API or CLI caller, never a test layer. -->

| Task | Behaviour to prove      | Observed by   |
| ---- | ----------------------- | ------------- |
| 1    | {{observable behaviour}} | {{actor}} |
