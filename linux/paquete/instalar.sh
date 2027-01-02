#!/usr/bin/env bash
# Instala Anya desde el paquete descargado: la copia a tu carpeta de datos y la añade al lanzador.
# No pide permisos de administrador.
set -euo pipefail
origen="$(cd "$(dirname "$(readlink -f "$0")")" && pwd)"
datos="${XDG_DATA_HOME:-$HOME/.local/share}"
destino="$datos/anya-app"
falla() { echo "$1" >&2; exit 1; }

[ "$(uname -m)" = x86_64 ] || falla "Este paquete es solo para x86_64."
[ -x "$origen/electron/electron" ] && [ -f "$origen/linux/nucleo.node" ] || falla "El paquete está incompleto. Descárgalo de nuevo."
if [ -e "$destino" ] && [ ! -f "$destino/linux/nucleo.node" ]; then
  falla "Ya existe $destino y no parece una instalación de Anya. No se toca."
fi

if [ "$origen" != "$destino" ]; then
  mkdir -p "$datos"
  nuevo="$(mktemp -d "$datos/anya-app.XXXXXX")"
  cp -a "$origen/." "$nuevo/"
  chmod 755 "$nuevo"
  if [ -e "$destino" ]; then rm -rf "${destino:?}"; fi
  mv "$nuevo" "$destino"
fi

mkdir -p "$datos/applications"
cat > "$datos/applications/anya.desktop" <<FIN
[Desktop Entry]
Type=Application
Name=Anya
Comment=Apple Music
Exec="$destino/electron/electron" "$destino/linux"
Icon=$destino/linux/iconos/brasa.png
Categories=AudioVideo;Audio;Player;
StartupWMClass=anya
FIN
echo "Anya instalada en $destino. Ábrela desde el lanzador."

# Chromium aísla las páginas con espacios de nombres. Algunas distribuciones (Ubuntu 23.10 y
# posteriores) los restringen; entonces usa su ayudante, que necesita ser de root.
sys="${ANYA_SYS_KERNEL:-/proc/sys/kernel}"
if [ "$(cat "$sys/apparmor_restrict_unprivileged_userns" 2>/dev/null)" = 1 ] ||
   [ "$(cat "$sys/unprivileged_userns_clone" 2>/dev/null)" = 0 ]; then
  echo
  echo "Tu sistema restringe el aislamiento que usa Anya. Para que abra, ejecuta:"
  echo "  sudo chown root:root \"$destino/electron/chrome-sandbox\""
  echo "  sudo chmod 4755 \"$destino/electron/chrome-sandbox\""
fi
