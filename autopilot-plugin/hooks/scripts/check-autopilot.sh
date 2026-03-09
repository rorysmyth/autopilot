#!/bin/bash
# SessionStart hook: detect .autopilot/ and check for vision files

AUTOPILOT_DIR=".autopilot"

if [ -d "$AUTOPILOT_DIR" ]; then
  if [ ! -f "$AUTOPILOT_DIR/vision/vision.md" ]; then
    echo "Autopilot detected but no vision session found."
    echo "Run /autopilot-vision to conduct a product vision session."
    echo "Then run 'autopilot run' to start autonomous development."
  fi
fi
