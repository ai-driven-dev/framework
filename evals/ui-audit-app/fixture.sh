#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-book-app-built.sh" '.badge { display: none; }
[data-state="empty"] button { background: #b3261e !important; }
[data-state="error"] button { margin-block-start: 5rem !important; }'
