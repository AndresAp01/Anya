#!/usr/bin/env bash
# Compila el núcleo y añade Anya al lanzador. Apunta a esta copia del repositorio.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
[ -x node_modules/electron/dist/electron ] || { npm ci && node node_modules/electron/install.js; }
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
