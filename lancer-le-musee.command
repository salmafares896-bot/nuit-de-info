#!/bin/sh
# macOS / Linux : double-cliquez (ou lancez « sh lancer-le-musee.command ») pour ouvrir le musée.
cd "$(dirname "$0")" || exit 1
PORT=8765
URL="http://localhost:$PORT/"
open_url() { (sleep 1; if command -v open >/dev/null 2>&1; then open "$URL"; else xdg-open "$URL" >/dev/null 2>&1; fi) & }
echo ""
echo "  Le Musée des Réussites de l'Humanité est ouvert : $URL"
echo "  Laissez cette fenêtre ouverte pendant la visite ; fermez-la (ou Ctrl+C) pour arrêter."
echo ""
if command -v python3 >/dev/null 2>&1; then open_url; exec python3 -m http.server "$PORT"
elif command -v python >/dev/null 2>&1; then open_url; exec python -m http.server "$PORT"
elif command -v php >/dev/null 2>&1; then open_url; exec php -S "localhost:$PORT"
elif command -v ruby >/dev/null 2>&1; then open_url; exec ruby -run -e httpd . -p "$PORT"
elif command -v npx >/dev/null 2>&1; then open_url; exec npx --yes http-server -p "$PORT" -c-1
else
  echo "Aucun serveur trouvé (python3, php, ruby ou node). Installez Python 3 puis relancez."
  read -r _
fi
