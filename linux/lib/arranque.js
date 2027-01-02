// Abrir Anya con la sesión, oculta. Es una entrada XDG de arranque y solo se crea si se pide.

const fs = require("node:fs");
const path = require("node:path");

const archivo = (carpeta) => path.join(carpeta, "anya.desktop");

const estaActivo = (carpeta) => fs.existsSync(archivo(carpeta));

const activar = (carpeta, comando) => {
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(archivo(carpeta),
    `[Desktop Entry]\nType=Application\nName=Anya\nExec=${comando} --oculta\n`);
};

const desactivar = (carpeta) => fs.rmSync(archivo(carpeta), { force: true });

module.exports = { estaActivo, activar, desactivar };
