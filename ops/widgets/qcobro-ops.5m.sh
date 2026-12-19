#!/usr/bin/env bash
# <swiftbar.title>qcobro-ops</swiftbar.title>
# <swiftbar.desc>Contacts, recovered money, campaigns and open alerts, from QCobro's ops API</swiftbar.desc>
# <swiftbar.hideAbout>true</swiftbar.hideAbout>
# <swiftbar.hideRunInTerminal>true</swiftbar.hideRunInTerminal>
# <swiftbar.hideDisablePlugin>true</swiftbar.hideDisablePlugin>
# <swiftbar.hideSwiftBar>true</swiftbar.hideSwiftBar>
# <swiftbar.hideLastUpdated>true</swiftbar.hideLastUpdated>
#
# SwiftBar plugin. Runs every 5 minutes (from the file name), and fetches on every run. Setup:
# ops/widgets/README.md.
#
# Called with no argument it prints the menu. The menu items call it again with one word:
#   refresh | image | copy | quit | open [<kind> <key>] | mute <kind> <key>
# Anything else is ignored.

set -euo pipefail
PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"

SELF=${BASH_SOURCE[0]}
while [ -L "$SELF" ]; do # follow the symlink SwiftBar uses
  t=$(readlink "$SELF")
  case $t in /*) SELF=$t ;; *) SELF=$(dirname "$SELF")/$t ;; esac
done
DIR=$(cd "$(dirname "$SELF")" && pwd)

case "${1:-}" in
  "")
    "$DIR/fetch.sh" >/dev/null 2>&1 || true
    python3 -I "$DIR/menu.py" || echo "Q ✕"
    ;;
  refresh) ;; # SwiftBar runs the plugin again after it
  image)
    # The dropdown as one PNG card on the Desktop, also on the clipboard.
    out="$HOME/Desktop/QCobro metrics $(date '+%Y-%m-%d at %H.%M.%S').png"
    if python3 -I "$DIR/menu.py" --card | "$DIR/bin/card" "$out" >/dev/null 2>&1; then
      osascript -e 'on run {p}' -e 'set the clipboard to (read (POSIX file p) as «class PNGf»)' -e 'end run' "$out" >/dev/null 2>&1 || true
    fi
    ;;
  copy)
    python3 -I "$DIR/menu.py" last-json | pbcopy
    ;;
  quit)
    osascript -e 'tell application "SwiftBar" to quit' >/dev/null 2>&1 || true
    ;;
  open)
    link=$(python3 -I "$DIR/menu.py" link "${2:-}" "${3:-}")
    [ -z "$link" ] || open "$link"
    ;;
  mute)
    python3 -I "$DIR/menu.py" mute "${2:-}" "${3:-}"
    ;;
esac
