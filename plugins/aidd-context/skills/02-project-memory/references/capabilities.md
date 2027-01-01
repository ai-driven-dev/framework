# Capabilities

| Capability | File | Detected when | Accepted names |
| --- | --- | --- | --- |
| `core` | `project-brief.md` | always | - |
| `core` | `architecture.md` | always | - |
| `core` | `codebase-map.md` | always | - |
| `core` | `coding-assertions.md` | always | - |
| `core` | `testing.md` | always | - |
| `core` | `vcs.md` | always | - |
| `ecosystem` | `ecosystem.md` | always | `integration.md` |
| `backlog` | `backlog.md` | backlog artifacts, issue templates, a ticketing tool, or backlog conventions | - |
| `sources` | `sources.md` | analytics, a support desk, survey or interview tooling, or a competitor watchlist the team reads | - |
| `po-practices` | `po-practices.md` | a written research protocol, prioritization method, or impact rule the team follows | - |
| `deployment` | `deployment.md` | CI config, a `Dockerfile`, or infrastructure-as-code | `infra.md` |
| `api` | `api.md` | a server framework, or a `routes/`, `controllers/` or `api/` dir | - |
| `cli` | `cli.md` | a `bin` field or a command-line parser | - |
| `package` | `package.md` | a publishable manifest with an importable entry | - |
| `auth` | `auth.md` | an auth library, middleware, or module | - |
| `database` | `database.md` | an ORM or driver, a `migrations/` dir, or a schema file | - |
| `data` | `data.md` | notebooks, a data-versioning or ML tool, or pipeline files | - |
| `messaging` | `messaging.md` | a queue or broker with producers or consumers | - |
| `realtime` | `realtime.md` | a websocket or SSE library, or a socket endpoint | - |
| `ui` | `ui.md` | a web frontend framework (not React Native), or a `components/`, `pages/` or `views/` dir | `design.md`, `forms.md`, `navigation.md` |
| `mobile` | `mobile.md` | an `ios/` or `android/` dir, React Native, or Flutter | - |
| `desktop` | `desktop.md` | Electron, Tauri, or a native desktop toolkit | - |
| `browsing` | `browsing.md` | a browser tool the agents can drive, declared in the repo or available on the machine, or a site the person names for them | - |

| Case | Do |
| --- | --- |
| A template line in `{{…}}` | a question the writer answers; with no answer it is dropped |
| A signal that holds something else, such as `controllers/` in a command-line tool | not detected: neither an item nor a question |
| A capability answered no | no file, and no other file names it |
| A row's file the team keeps in `internal/`, `external/` or under an Accepted name | its facts are written there |
| A conditional row with no answer at all | writes no file; an always row is written whatever |
| A file already present | its capability held when the bank was written |
| What a file holds | the `description` and the sections of its template in `assets/templates/memory/` |
| Detecting a capability | the table and a concrete repo fact, never the domain |
