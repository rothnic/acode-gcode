#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
mkdir -p dist
stage="$(mktemp -d dist/package.XXXXXX)"
trap 'rm -r "$stage"' EXIT
trap 'exit 1' HUP INT TERM
{
    printf '%s\n' '(() => {' '  "use strict";'
    cat plugin/formatter.js plugin/main.js
    printf '%s\n' '})();'
} > "$stage/main.js"
zip -q -X -j "$stage/acode-gcode.zip" plugin/plugin.json "$stage/main.js" plugin/icon.png README.md
mv "$stage/acode-gcode.zip" dist/acode-gcode.zip
