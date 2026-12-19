#!/usr/bin/env bash
#
# Reads QCobro's ops API and keeps a validated copy of its answer in ~/.cache/qcobro-ops.
#
# The url and the token come from ~/.config/qcobro-ops/config (README.md), parsed, never sourced.
# They reach curl only on stdin (--config -), written with the shell's builtin, never as arguments.
# The answer is validated (validate.py) before it is stored.
#
# ~/.cache/qcobro-ops/status is "<status> <epoch>": ok, config, http_<n>, unreachable, query_failed,
# oversize, no_valid_data or python.

set -euo pipefail
umask 077

[ -n "${HOME:-}" ] || exit 1
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
CONFIG=$HOME/.config/qcobro-ops/config
CACHE=$HOME/.cache/qcobro-ops
MAX_BYTES=2097152

mkdir -p "$CACHE"
chmod 700 "$CACHE"

finish() { # <status>
  local tmp
  tmp=$(mktemp "$CACHE/.status.XXXXXX")
  printf '%s %s\n' "$1" "$(date +%s)" >"$tmp"
  mv "$tmp" "$CACHE/status"
  exit 0
}

URL="" TOKEN=""
load_config() { # returns 1 on a missing file, another key or a bad value
  local line key val
  [ -f "$CONFIG" ] || return 1
  while IFS= read -r line || [ -n "$line" ]; do
    case "$line" in '' | '#'*) continue ;; esac
    key=${line%%=*}
    val=${line#*=}
    [ "$key" != "$line" ] || return 1
    case "$key" in
      url) URL=$val ;;
      token) TOKEN=$val ;;
      console) ;; # menu.py reads it
      *) return 1 ;;
    esac
  done <"$CONFIG"
  # The token never crosses a network in the clear: plain http is only for this computer.
  [[ $URL =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?$ || $URL =~ ^http://(localhost|127\.0\.0\.1)(:[0-9]+)?$ ]] \
    && [[ $TOKEN =~ ^s[0-9a-f]{32}$ ]]
}

command -v python3 >/dev/null 2>&1 || finish python
load_config || finish config

raw=$(mktemp "$CACHE/.raw.XXXXXX")
out=$(mktemp "$CACHE/.out.XXXXXX")
trap 'rm -f "$raw" "$out"' EXIT

rc=0
code=$(printf 'url = "%s/api/ops/metrics"\nheader = "Authorization: Bearer %s"\n' "$URL" "$TOKEN" \
  | curl -s --config - --fail-with-body --max-time 25 --max-filesize "$MAX_BYTES" -o "$raw" -w '%{http_code}') || rc=$?

[ "$rc" -ne 63 ] && [ "$(wc -c <"$raw" | tr -d ' ')" -le "$MAX_BYTES" ] || finish oversize
[ "$rc" -eq 0 ] || [ "$rc" -eq 22 ] || finish unreachable
[ "$code" != 503 ] || finish query_failed
[ "$code" = 200 ] || finish "http_$code"
python3 -I "$HERE/validate.py" <"$raw" >"$out" && [ -s "$out" ] || finish no_valid_data
mv "$out" "$CACHE/snapshot.json"
finish ok
