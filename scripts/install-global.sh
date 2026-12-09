#!/usr/bin/env bash
# Install personal defaults (language policy + workflow) into the user-level instruction file
# of each AI coding tool, so they apply even in repositories without AGENTS.md.
#   Claude Code: ~/.claude/CLAUDE.md
#   Codex:       ~/.codex/AGENTS.md   (or $CODEX_HOME/AGENTS.md)
#   Gemini CLI:  ~/.gemini/GEMINI.md
# Only the block between ai-workflow:global markers is managed; your other content is kept.
# Usage: scripts/install-global.sh [--dry-run] [--uninstall]
set -euo pipefail

KIT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RULES="$KIT_DIR/global/global-rules.md"
START="<!-- ai-workflow:global:start -->"
END="<!-- ai-workflow:global:end -->"
DRY_RUN=0; UNINSTALL=0
for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --uninstall) UNINSTALL=1 ;;
    -h|--help) sed -n '2,9p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "未知參數：$arg" >&2; exit 2 ;;
  esac
done

TARGETS=(
  "$HOME/.claude/CLAUDE.md"
  "${CODEX_HOME:-$HOME/.codex}/AGENTS.md"
  "$HOME/.gemini/GEMINI.md"
)

BLOCK="$START
$(cat "$RULES")
$END"

for f in "${TARGETS[@]}"; do
  existing=""; [ -f "$f" ] && existing="$(cat "$f")"
  # Strip any previous managed block.
  stripped="$(printf '%s\n' "$existing" | awk -v s="$START" -v e="$END" '$0==s{skip=1;next} $0==e{skip=0;next} !skip')"
  stripped="$(printf '%s' "$stripped" | sed -e :a -e '/^\n*$/{$d;N;ba' -e '}')"  # trim trailing blank lines
  if [ "$UNINSTALL" = 1 ]; then new="$stripped"
  elif [ -n "$stripped" ]; then new="$stripped

$BLOCK"
  else new="$BLOCK"; fi

  if [ "$new" = "$existing" ]; then echo "  最新：$f"; continue; fi
  if [ "$DRY_RUN" = 1 ]; then echo "  [dry-run] 會更新：$f"; continue; fi
  mkdir -p "$(dirname "$f")"
  [ -f "$f" ] && cp "$f" "$f.bak"
  if [ -z "$new" ]; then rm -f "$f"; echo "  已移除（內容已空）：$f"; continue; fi
  printf '%s\n' "$new" > "$f"
  echo "  已更新：$f$([ -f "$f.bak" ] && echo "（備份：$f.bak）")"
done
