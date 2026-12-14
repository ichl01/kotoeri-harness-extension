#!/usr/bin/env bash
set -euo pipefail

if [[ "$(uname -s)" != "Darwin" ]]; then
  echo "Error: build-safari.sh must be run on macOS with Xcode installed." >&2
  exit 1
fi

npm run build

if ! xcrun --find safari-web-extension-converter >/dev/null 2>&1; then
  echo "Error: safari-web-extension-converter not found. Full Xcode.app (not just CommandLineTools) is required to build Safari Web Extensions." >&2
  exit 1
fi

xcrun safari-web-extension-converter dist \
  --project-location safari \
  --app-name "kotoeri-harness Extension" \
  --bundle-identifier dev.kotoeri-harness.extension \
  --macos-only \
  --no-prompt \
  --force

echo "Generated Xcode project at ./safari/kotoeri-harness Extension/"
echo "Open it in Xcode and run Build/Run, then enable the extension in Safari Settings > Extensions."
