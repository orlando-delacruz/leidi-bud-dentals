#!/bin/bash
# Prepares a Claude Code cloud session (used from the phone). Does nothing on a laptop.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
set -e

# The project needs Node 24; cloud machines default to an older version.
export PATH="/opt/node24/bin:$PATH"
if [ -n "$CLAUDE_ENV_FILE" ]; then
  echo 'export PATH="/opt/node24/bin:$PATH"' >> "$CLAUDE_ENV_FILE"
fi

cd "$CLAUDE_PROJECT_DIR"
[ -d node_modules ] || npm ci >&2
