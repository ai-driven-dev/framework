# Backlog

- Tool: GitHub Issues hold the work items, reached with `gh`; GitHub Discussions weigh ideas before they become issues.
- Authority: Issues for the item, its type and scope; the AIDD Roadmap board (`ai-driven-dev` org project 8) for order and status; milestones for themes.
- Planning: one milestone per theme; none means backlog.
- Relations: an `aidd_docs/tasks/` folder is grouped by its parent document, and a sub-document's status never moves its parent. Task documents never replace the issue.
- Ordering: a milestone or a `Priority` (`Urgent`, `High`, `Medium`, `Low`), never both. A public reaction is a signal; Members and Maintainers each cast one counted vote, and a Maintainer breaks ties.

## Representation

| Artifact | Tool | Native representation |
| --- | --- | --- |
| Feature | GitHub Issues | issue type `Feature`, form Quick Contribution |
| Bug | GitHub Issues | issue type `Bug`, form Bug Report |
| Task | GitHub Issues | issue type `Task`, form Detailed Contribution |
| Theme | Milestones | one milestone |
| Idea | GitHub Discussions | a discussion, ranked by reactions |

- The issue form stamps the type; nobody sets it by hand. Labels categorize nothing.

## Workflow

| Status | Meaning |
| --- | --- |
| Ideation | weighed, not agreed |
| Todo | agreed, not started |
| In Progress | being worked |
| In review | a pull request is open |
| Done | merged |

- A human or an agent moves the board by hand through `gh`; no workflow advances it.
