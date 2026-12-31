---
description: which test each change needs, and how to write it
---

# Testing

## Layers

| Change | Test |
| --- | --- |
| {{a kind of change}} | {{the test it gets, and the command that runs it}} |

## Conventions

- {{How are mocks, fixtures and test data handled, and what must not be mocked?}}
- {{Where does a new test file go, and which name or suffix selects its layer?}}
- Narrowest run: {{Which command runs one test file, or only what a change can break?}}

## Browser QA

- Entry: {{which command starts the application, and at which URL?}}
- Auth: {{which test identity or bootstrap logs in, without secrets?}}
- State: {{which fixture source and which reset command give a known state?}}
