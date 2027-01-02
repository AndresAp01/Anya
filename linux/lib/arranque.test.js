const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { estaActivo, activar, desactivar } = require("./arranque");

test("activar y desactivar el arranque con la sesión", (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "anya-"));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const carpeta = path.join(base, "autostart"); // todavía no existe

  assert.equal(estaActivo(carpeta), false);
  activar(carpeta, '"/ruta/electron" "/ruta/anya"');
  assert.equal(estaActivo(carpeta), true);
  const archivo = fs.readFileSync(path.join(carpeta, "anya.desktop"), "utf8");
  assert.match(archivo, /^Exec="\/ruta\/electron" "\/ruta\/anya" --oculta$/m);
  desactivar(carpeta);
  assert.equal(estaActivo(carpeta), false);
  desactivar(carpeta);
});
