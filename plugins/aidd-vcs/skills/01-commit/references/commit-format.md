# Commit format

The format of a commit message when the project sets no commit rules.

```text
type(scope): description

[optional body]

[optional footer]
```

| Part | Rule |
| --- | --- |
| Type | one of the types below |
| Scope | the component or module affected, optional but recommended |
| Description | lowercase, no period, at most 72 characters |
| Body | after a blank line, wrapped at 72 characters |
| Footer | `BREAKING CHANGE: describe breaking change`, `Fixes #123`, `Closes #456` |

| Type | Usage |
| --- | --- |
| `feat` | New feature |
| `fix` | Bug fix |
| `docs` | Documentation only |
| `refactor` | Code change, no feature or fix |
| `perf` | Performance improvement |
| `test` | Add or update tests |
| `chore` | Build, config, deps |
| `style` | Formatting, no logic change |
| `ci` | CI/CD configuration |
| `revert` | Revert previous commit |

Example:

```text
fix(db): resolve connection pool leak

Connection pool wasn't releasing connections properly
under high load conditions.

Fixes #123
Closes #456
```
