#!/bin/bash
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
umask 077
if lsof -nP -iTCP:3100 -sTCP:LISTEN >/dev/null; then
 echo "Порт 3100 уже занят. Проверьте открытое окно DIMBOX."
 exit 1
fi
if ! command -v cloudflared >/dev/null 2>&1; then
 echo "Не найден cloudflared. Установите его командой: brew install cloudflared"
 exit 1
fi
echo 'DIMBOX Online • Для остановки нажмите Ctrl+C'
nodebin=node
if [ -x ../DIMBOX-Mac/runtime/node ]; then nodebin=../DIMBOX-Mac/runtime/node; fi
"$nodebin" server.js --online --open
