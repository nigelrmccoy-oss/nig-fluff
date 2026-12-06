#!/bin/bash
# Play Nig-Fluff locally: dev server on http://127.0.0.1:5203/
cd "$(dirname "$0")" || exit 1
[ -d node_modules ] || npm install
if ! ss -ltn | grep -q ':5203 '; then npx --no-install vite --port 5203 --strictPort --host 127.0.0.1 & SRV=$!; sleep 4; fi
xdg-open http://127.0.0.1:5203/ >/dev/null 2>&1
echo "Nig-Fluff at http://127.0.0.1:5203/  - close this window to stop."
[ -n "$SRV" ] && wait $SRV || read -p "Press Enter to close"
