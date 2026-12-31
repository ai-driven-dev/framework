# Capabilities

| Capability | File | Detected when | Always | Accepted names |
| --- | --- | --- | --- | --- |
| `core` | `project-brief.md` | always | yes | - |
| `core` | `architecture.md` | always | yes | - |
| `core` | `codebase-map.md` | always | yes | - |
| `core` | `coding-assertions.md` | always | yes | - |
| `core` | `testing.md` | always | yes | - |
| `core` | `vcs.md` | always | yes | - |
| `ecosystem` | `ecosystem.md` | always | yes | `integration.md` |
| `backlog` | `backlog.md` | backlog artifacts, issue templates, a ticketing tool, or backlog conventions | no | - |
| `sources` | `sources.md` | analytics, a support desk, survey or interview tooling, or a competitor watchlist the team reads | no | - |
| `po-practices` | `po-practices.md` | a written research protocol, prioritization method, or impact rule the team follows | no | - |
| `deployment` | `deployment.md` | CI config, a `Dockerfile`, or infrastructure-as-code | no | `infra.md` |
| `api` | `api.md` | a server framework, or a `routes/`, `controllers/` or `api/` dir | no | - |
| `cli` | `cli.md` | a `bin` field or a command-line parser | no | - |
| `package` | `package.md` | a publishable manifest with an importable entry | no | - |
| `auth` | `auth.md` | an auth library, middleware, or module | no | - |
| `database` | `database.md` | an ORM or driver, a `migrations/` dir, or a schema file | no | - |
| `data` | `data.md` | notebooks, a data-versioning or ML tool, or pipeline files | no | - |
| `messaging` | `messaging.md` | a queue or broker with producers or consumers | no | - |
| `realtime` | `realtime.md` | a websocket or SSE library, or a socket endpoint | no | - |
| `ui` | `ui.md` | a web frontend framework (not React Native), or a `components/`, `pages/` or `views/` dir | no | `design.md`, `forms.md`, `navigation.md` |
| `mobile` | `mobile.md` | an `ios/` or `android/` dir, React Native, or Flutter | no | - |
| `desktop` | `desktop.md` | Electron, Tauri, or a native desktop toolkit | no | - |
| `browsing` | `browsing.md` | a browser tool the agents can drive, declared in the repo or available on the machine, or a site the person names for them | no | - |

| Case | Do |
| --- | --- |
| A template line in `{{…}}` | a question the writer answers; with no answer it is dropped |
| A conditional row with no answer at all | writes no file; an always row is written whatever |

- What a file holds: the `description` and the sections of its template in `assets/templates/memory/`.
- Detect from the table and a concrete repo fact, never the domain; `browsing` also counts a tool available on the machine.
- A file present means its capability held when the bank was written.
