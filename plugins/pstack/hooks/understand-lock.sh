#!/bin/sh
# Keeps an /understand session from editing project files. A hook in the skill's
# own frontmatter is lost when the session is resumed, so the lock is a marker
# file named after the session.
#   lock   UserPromptExpansion: mark this session
#   check  PreToolUse: when this session is marked, exit 2 blocks the call,
#          unless the file is outside the project and every git repository
set -eu

input=$(cat)

# The first string value of a key. A key inside file content has escaped
# quotes, so it never matches.
field() {
  printf '%s' "$input" | grep -oE "\"$1\" *: *\"[^\"]*\"" | head -n 1 | sed 's/^"[^"]*" *: *"//; s/"$//; s/\\\\/\//g'
}

id=$(field session_id) || id=
case "$id" in
  "" | *[!A-Za-z0-9_-]*) exit 0 ;;
esac
marker="${CLAUDE_PLUGIN_DATA}/understand/$id"

outside_projects() {
  path=$(field '(file|notebook)_path')
  case "$path" in
    /* | [A-Za-z]:/*) ;;
    *) return 1 ;;
  esac
  dir=$(dirname "$path")
  while [ ! -d "$dir" ]; do
    dir=$(dirname "$dir")
  done
  dir=$(CDPATH='' cd -P -- "$dir" && pwd) || return 1
  while :; do
    if [ -e "$dir/.git" ] || [ "$dir" -ef "${CLAUDE_PROJECT_DIR:-.}" ]; then
      return 1
    fi
    parent=$(dirname "$dir")
    [ "$parent" != "$dir" ] || return 0
    dir=$parent
  done
}

case "${1:-}" in
  lock)
    mkdir -p "${CLAUDE_PLUGIN_DATA}/understand"
    : > "$marker"
    ;;
  check)
    [ -f "$marker" ] || exit 0
    if outside_projects; then exit 0; fi
    echo "This is an /understand session, so project files stay unchanged. Keep discussing, or keep the change as a plan candidate that the user can send to a code session. A study page can go in a temp folder outside every project." >&2
    exit 2
    ;;
esac
