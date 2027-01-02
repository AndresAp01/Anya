#!/usr/bin/env bash
# Compila el núcleo y añade Anya al lanzador. Apunta a esta copia del repositorio.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

# La versión que pide package.json. Con otra (tras actualizar el repositorio) hay que bajarla de nuevo,
# o no llegarían sus arreglos de seguridad.
pedida="$(sed -n 's/.*electron-releases#v\([^"]*\)".*/\1/p' package.json)"
electron_listo() {
  [ -x node_modules/electron/dist/electron ] && [ "$(cat node_modules/electron/dist/version 2>/dev/null)" = "$pedida" ]
}
if ! electron_listo; then
  npm ci
  node node_modules/electron/install.js
  electron_listo || { echo "No se pudo descargar Electron $pedida. Revisa la conexión y vuelve a ejecutar." >&2; exit 1; }
fi
npm run nativo
destino="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
mkdir -p "$destino"
cat > "$destino/anya.desktop" <<FIN
[Desktop Entry]
Type=Application
Name=Anya
Comment=Apple Music
Exec="$PWD/node_modules/electron/dist/electron" "$PWD"
Icon=$PWD/iconos/brasa.png
Categories=AudioVideo;Audio;Player;
StartupWMClass=anya
FIN
echo "Anya instalada en $destino/anya.desktop"
