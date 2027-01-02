#!/usr/bin/env bash
# Arma dist/Anya-<versión>-linux-x86_64.tar.gz y su suma SHA-256. Solo entra lo que se lista aquí:
# en la carpeta del proyecto puede haber un perfil de desarrollo con la sesión de Apple.
set -euo pipefail
raiz="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)"
cd "$raiz"
[ -z "$(git status --porcelain)" ] || { echo "Hay cambios sin guardar: el paquete debe salir de un commit." >&2; exit 1; }
version="$(node -p 'require("./linux/package.json").version')"
nombre="Anya-$version-linux-x86_64"

(cd linux && npm ci && node node_modules/electron/install.js)
# Sin las rutas de este equipo dentro del binario.
RUSTFLAGS="--remap-path-prefix=$HOME=/build --remap-path-prefix=$raiz=/anya -C strip=symbols" \
  cargo build --release --locked --manifest-path linux/nativo/Cargo.toml

mkdir -p dist
trabajo="$(mktemp -d "$raiz/dist/paquete.XXXXXX")"
p="$trabajo/$nombre"
mkdir -p "$p/licencias"
git ls-files app/src/puente.js app/src/precarga.js linux/main.js linux/preload.js linux/sin-red.html \
  linux/package.json linux/lib linux/mini linux/iconos | grep -vE '\.test\.js$' |
  while read -r f; do install -D -m 644 "$f" "$p/$f"; done
install -m 755 linux/nativo/target/release/libanya_nativo.so "$p/linux/nucleo.node"
cp -a linux/node_modules/electron/dist "$p/electron"
install -m 755 linux/paquete/instalar.sh "$p/instalar.sh"
install -m 644 LICENSE "$p/LICENSE"
install -m 644 linux/node_modules/electron/LICENSE "$p/licencias/electron-castlabs.txt"
install -m 644 "$p/electron/LICENSE" "$p/licencias/electron.txt"
node linux/paquete/avisos.js > "$p/licencias/rust.txt"

# Comprobaciones: si algo de esto falla, no hay paquete.
[ -z "$(find "$p" -iname '*widevine*' -o -name .perfil -o -name .git -o -name '*.test.js' -o -name Cookies)" ] ||
  { echo "El paquete lleva algo que no debe." >&2; exit 1; }
if grep -rIl -e "$HOME" "$p" || strings "$p/linux/nucleo.node" | grep -q -e "$HOME"; then
  echo "El paquete lleva rutas de este equipo." >&2; exit 1
fi

tar -C "$trabajo" --owner=0 --group=0 --numeric-owner --sort=name -czf "dist/$nombre.tar.gz" "$nombre"
(cd dist && sha256sum "$nombre.tar.gz" > "$nombre.tar.gz.sha256")
rm -rf "${trabajo:?}"
echo "dist/$nombre.tar.gz"
