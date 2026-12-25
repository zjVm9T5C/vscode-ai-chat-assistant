#!/usr/bin/env bash
# run-tests.sh — offline, npm-free checks for AI Chat Assistant.
# Uses only Node's built-in test runner and local loopback HTTP servers.
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SRC_DIR"

for file in extension.js adapter.js auto-config.js chat-data.js chat.js code-detect.js secret-guard.js presets.js test/mock-vscode.js; do
    node --check "$file"
done
python3 -m json.tool package.json >/dev/null

node --test test/*.test.js
echo "all local tests passed"
