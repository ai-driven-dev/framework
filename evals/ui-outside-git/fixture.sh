#!/bin/bash
set -e
bash "$(dirname "$0")/../_shared/ui-project.sh"
# The project is no repository: the engine reads the code without git.
rm -rf .git
