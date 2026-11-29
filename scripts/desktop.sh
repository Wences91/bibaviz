#!/bin/sh
# Runs or packages the desktop app when the repository lives in a synced folder
# (OneDrive, Dropbox, iCloud…), where node_modules and build output should not be created.
# The toolchain is kept in BIBAVIZ_DEV_HOME (default: ~/.bibaviz-dev).
#
#   scripts/desktop.sh run            start the app from the sources
#   scripts/desktop.sh package [mac|win|linux]   build installers into $BIBAVIZ_DEV_HOME/dist
#
# Only the newest installers of each system stay in dist. Before building, the previous ones of that
# system move to $BIBAVIZ_DEV_HOME/dist-historial, in a folder named after the moment they were built.
#
# In an ordinary folder you do not need this script: use `npm install`, `npm start`, `npm run dist`.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEV="${BIBAVIZ_DEV_HOME:-$HOME/.bibaviz-dev}"
[ -d "$DEV/node/bin" ] && PATH="$DEV/node/bin:$PATH"
SHELL_DIR="$DEV/shell"
if [ ! -x "$SHELL_DIR/node_modules/.bin/electron" ]; then
  mkdir -p "$SHELL_DIR"
  cp "$ROOT/package.json" "$SHELL_DIR/package.json"
  (cd "$SHELL_DIR" && npm install --no-fund --no-audit)
fi
case "${1:-run}" in
  run)
    exec "$SHELL_DIR/node_modules/.bin/electron" "$ROOT"
    ;;
  package)
    STAGE="$DEV/stage"
    rm -rf "$STAGE" && mkdir -p "$STAGE"
    cp -R "$ROOT/app" "$ROOT/desktop" "$ROOT/build" "$ROOT/package.json" "$ROOT/LICENSE" "$STAGE/"
    rm -f "$STAGE/desktop/selftest.js"
    ln -s "$SHELL_DIR/node_modules" "$STAGE/node_modules"
    TARGET="${2:-mac}"
    case "$TARGET" in
      mac) OLD='*.dmg *.dmg.blockmap *-mac.zip *-mac.zip.blockmap' ;;
      win) OLD='*.exe *.exe.blockmap' ;;
      linux) OLD='*.AppImage' ;;
      *) OLD='' ;;
    esac
    if [ -n "$OLD" ] && [ -d "$DEV/dist" ]; then
      (cd "$DEV/dist"
        NEWEST="$(ls -t $OLD 2>/dev/null | head -n 1)"
        [ -n "$NEWEST" ] || exit 0
        KEEP="$DEV/dist-historial/$(date -r "$NEWEST" +%Y-%m-%d_%H%M)"
        mkdir -p "$KEEP"
        for f in $OLD; do [ -f "$f" ] && mv "$f" "$KEEP/"; done
        echo "Previous installers moved to $KEEP")
    fi
    (cd "$STAGE" && ./node_modules/.bin/electron-builder "--$TARGET" -c.directories.output="$DEV/dist" -c.electronDist="$SHELL_DIR/node_modules/electron/dist")
    echo "Installers in $DEV/dist"
    ;;
  *)
    echo "usage: scripts/desktop.sh [run|package [mac|win|linux]]" >&2; exit 1
    ;;
esac
