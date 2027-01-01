#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
mkdir -p dist
rm -f dist/acode-gcode.zip
zip -q -X -j dist/acode-gcode.zip plugin/plugin.json plugin/main.js plugin/icon.png README.md
