#!/usr/bin/env bash

CACHE_FILE="/tmp/glm-usage-hud.txt"
CACHE_MAX_AGE=300  # 5 minutes
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
GLM_FETCH="$SCRIPT_DIR/glm-usage-cache.mjs"

# Find the HUD plugin directory
plugin_dir=$(ls -d "${CLAUDE_CONFIG_DIR:-$HOME/.claude}"/plugins/cache/*/claude-hud/*/ 2>/dev/null \
  | awk -F/ '{ print $(NF-1) "\t" $(0) }' \
  | grep -E '^[0-9]+\.[0-9]+\.[0-9]+\t' \
  | sort -t. -k1,1n -k2,2n -k3,3n -k4,4n \
  | tail -1 | cut -f2-)

# Get terminal width
cols=$(stty size </dev/tty 2>/dev/null | awk '{print $2}')
export COLUMNS=$(( ${cols:-120} > 4 ? ${cols:-120} - 4 : 1 ))

# Run original HUD, capture output
hud_output=$(node "${plugin_dir}dist/index.js" 2>/dev/null)

# Check if cache needs refresh
need_refresh=false
if [ ! -f "$CACHE_FILE" ]; then
  need_refresh=true
else
  if [[ "$OSTYPE" == "darwin"* ]]; then
    cache_age=$(( $(date +%s) - $(stat -f %m "$CACHE_FILE" 2>/dev/null || echo 0) ))
  else
    cache_age=$(( $(date +%s) - $(stat -c %Y "$CACHE_FILE" 2>/dev/null || echo 0) ))
  fi
  if [ "$cache_age" -gt "$CACHE_MAX_AGE" ]; then
    need_refresh=true
  fi
fi

# Background refresh if needed
if [ "$need_refresh" = true ]; then
  nohup node "$GLM_FETCH" >/dev/null 2>&1 &
fi

# Read cached GLM usage
glm_usage=""
if [ -f "$CACHE_FILE" ]; then
  glm_usage=$(cat "$CACHE_FILE")
fi

# Combine output: append GLM usage to the context bar line
if [ -n "$glm_usage" ]; then
  echo "$hud_output" | while IFS= read -r line; do
    if echo "$line" | grep -qE '(Context|上下文|█.*%)'; then
      echo "${line} │ ${glm_usage}"
    else
      echo "$line"
    fi
  done
else
  echo "$hud_output"
fi
