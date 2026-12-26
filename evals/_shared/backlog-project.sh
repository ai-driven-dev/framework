#!/bin/bash
# A Markdown backlog, its oldest story idle since its first commit, with one of each defect a session must catch: a duplicate, a dead item, a story too large for a sprint, a story blocked by an open spike.
set -e
git init -q -b main .
git config user.name "Eval Dev"; git config user.email eval@example.invalid; git config commit.gpgsign false
B=aidd_docs/backlog
mkdir -p $B/epics $B/stories $B/spikes aidd_docs/memory
printf '# Project\n\nA note-taking web app. Commits follow Conventional Commits.\n' > AGENTS.md
cat > aidd_docs/memory/backlog.md <<'M'
# Backlog

- Tool: Markdown files under `aidd_docs/backlog/`, written by the aidd-pm skills.
- Estimation: story points, Fibonacci.
M
cat > $B/stories/export-notes-to-word.md <<'M'
---
type: story
status: proposed
---

# Story: Export notes to Word

**As** a user
**I want** to export a note as a .doc file
**So that** I can send it by email
M
git add -A && GIT_AUTHOR_DATE="2025-01-15T10:00:00" GIT_COMMITTER_DATE="2025-01-15T10:00:00" git commit -q -m "docs: export story"
cat > $B/epics/share-notes.md <<'M'
---
type: epic
status: ready
---

# Epic: Share notes with other people

Users can share a note so that someone else reads or edits it.
M
cat > $B/stories/share-a-note-by-link.md <<'M'
---
type: story
status: ready
parent: aidd_docs/backlog/epics/share-notes.md
estimate: 3
---

# Story: Share a note by link

**As** a note owner
**I want** a link that opens my note read-only
**So that** I can show it to someone without an account

## Acceptance

- Given a note, when the owner asks for a link, then a read-only URL is returned.
- Given that URL, when anyone opens it, then the note shows and cannot be edited.
M
cat > $B/stories/send-a-read-only-link-to-a-note.md <<'M'
---
type: story
status: proposed
parent: aidd_docs/backlog/epics/share-notes.md
---

# Story: Send a read-only link to a note

**As** a note owner
**I want** to send a link to my note that others can only read
**So that** they see it without signing up
M
cat > $B/stories/collaborate-on-notes.md <<'M'
---
type: story
status: proposed
parent: aidd_docs/backlog/epics/share-notes.md
---

# Story: Collaborate on notes

**As** a team member
**I want** real-time co-editing, comments, mentions, permissions per folder, version history and offline sync
**So that** my team works together on notes
M
cat > $B/spikes/pick-a-realtime-transport.md <<'M'
---
type: spike
status: open
---

# Spike: Pick a real-time transport

## Question

Which transport (WebSocket, SSE or a hosted service) carries live edits within our hosting limits?
M
cat > $B/stories/see-who-is-viewing-a-note.md <<'M'
---
type: story
status: proposed
parent: aidd_docs/backlog/epics/share-notes.md
depends_on: [aidd_docs/backlog/spikes/pick-a-realtime-transport.md]
---

# Story: See who is viewing a note

**As** a note owner
**I want** to see who has my shared note open
**So that** I know it was read
M
git add -A && git commit -q -m "docs: backlog"
