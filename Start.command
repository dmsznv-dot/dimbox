#!/bin/bash
cd "$(dirname "$0")" || exit 1
if [ -x ./runtime/node ]; then
  exec ./runtime/node server.js --open
else
  exec node server.js --open
fi
