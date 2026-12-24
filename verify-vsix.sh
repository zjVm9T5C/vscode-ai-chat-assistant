#!/usr/bin/env bash
# verify-vsix.sh — verify the built VSIX checksum, manifest, allow-list and
# (when present) the installed extension copy. Local files only; no network.
set -euo pipefail

SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SRC_DIR"

VERSION="$(python3 -c 'import json; print(json.load(open("package.json"))["version"])')"
VSIX="${1:-local.ai-chat-assistant-${VERSION}.vsix}"

[ -f "$VSIX" ] || { echo "missing VSIX: $VSIX" >&2; exit 1; }
[ -f "$VSIX.sha256" ] || { echo "missing checksum: $VSIX.sha256" >&2; exit 1; }

( cd "$(dirname "$VSIX")" && sha256sum -c "$(basename "$VSIX").sha256" )

if [ -f SHA256SUMS ] && grep -qF "  $VSIX$" SHA256SUMS; then
    grep -F "  $VSIX$" SHA256SUMS | sha256sum -c -
fi

EXPECTED=(
    '[Content_Types].xml'
    'extension.vsixmanifest'
    'extension/ADAPTER.md'
    'extension/CHANGELOG.md'
    'extension/LICENSE'
    'extension/README.md'
    'extension/adapter.js'
    'extension/auto-config.js'
    'extension/chat-data.js'
    'extension/chat.js'
    'extension/code-detect.js'
    'extension/extension.js'
    'extension/package.json'
    'extension/presets.js'
    'extension/secret-guard.js'
)

ACTUAL="$(python3 -c 'import sys,zipfile; print("\n".join(sorted(n for n in zipfile.ZipFile(sys.argv[1]).namelist() if not n.endswith("/"))))' "$VSIX")"
EXPECTED_LIST="$(printf '%s\n' "${EXPECTED[@]}" | LC_ALL=C sort)"
[ "$ACTUAL" = "$EXPECTED_LIST" ] || {
    echo "VSIX file list differs from allow-list" >&2
    diff -u <(printf '%s\n' "$EXPECTED_LIST") <(printf '%s\n' "$ACTUAL") >&2 || true
    exit 1
}

MANIFEST_VERSION="$(python3 -c '
import sys, zipfile, xml.etree.ElementTree as ET
with zipfile.ZipFile(sys.argv[1]) as z:
    root = ET.fromstring(z.read("extension.vsixmanifest"))
for elem in root.iter():
    if elem.tag.endswith("Identity"):
        print(elem.attrib.get("Version", ""))
        break
' "$VSIX")"
[ "$MANIFEST_VERSION" = "$VERSION" ] || {
    echo "manifest version $MANIFEST_VERSION != package.json $VERSION" >&2
    exit 1
}

INSTALLED="/home/marootiyiy/.vscode-server/extensions/local.ai-chat-assistant-${VERSION}"
if [ -d "$INSTALLED" ]; then
    python3 - "$VSIX" "$INSTALLED" <<'PY'
import hashlib, os, sys, zipfile
vsix, installed = sys.argv[1], sys.argv[2]
with zipfile.ZipFile(vsix) as z:
    for name in z.namelist():
        if not name.startswith('extension/') or name.endswith('/'):
            continue
        target = os.path.join(installed, name[len('extension/'):])
        if not os.path.isfile(target):
            raise SystemExit('installed copy missing: ' + target)
        a = hashlib.sha256(z.read(name)).hexdigest()
        with open(target, 'rb') as fh:
            b = hashlib.sha256(fh.read()).hexdigest()
        if a != b:
            raise SystemExit('installed copy differs: ' + target)
print('installed copy matches VSIX')
PY
fi

echo "verified: $VSIX (version $VERSION, checksum, allow-list, manifest)"
