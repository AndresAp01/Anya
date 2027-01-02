const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { ICONOS, leerElegido, guardarElegido, rutas, ponerEnLanzador } = require("./iconos");

const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), "anya-icono-"));

test("cada icono tiene su imagen grande y la de la barra", () => {
  for (const { id } of ICONOS) {
    for (const ruta of Object.values(rutas(id))) assert.ok(fs.existsSync(ruta), ruta);
  }
});

test("por defecto es Brasa y recuerda el elegido", () => {
  const c = carpeta();
  assert.equal(leerElegido(c), "brasa");
  guardarElegido(c, "arena");
  assert.equal(leerElegido(c), "arena");
});

test("ignora un nombre que no existe", () => {
  const c = carpeta();
  fs.writeFileSync(path.join(c, "icono.txt"), "../../etc/passwd");
  assert.equal(leerElegido(c), "brasa");
});

test("cambia el icono del lanzador solo si es el de esta copia", () => {
  const lanzador = path.join(carpeta(), "anya.desktop");
  const texto = '[Desktop Entry]\nExec="/x/linux/node_modules/electron/dist/electron" "/x/linux"\nIcon=/x/linux/icono.png\nName=Anya\n';
  fs.writeFileSync(lanzador, texto);
  ponerEnLanzador(lanzador, "/otra/linux", "/n.png");
  assert.equal(fs.readFileSync(lanzador, "utf8"), texto);
  ponerEnLanzador(lanzador, "/x/linux", "/x/linux/iconos/arena.png");
  assert.equal(fs.readFileSync(lanzador, "utf8"), texto.replace("/x/linux/icono.png", "/x/linux/iconos/arena.png"));
  ponerEnLanzador("/no/existe.desktop", "/x/linux", "/n.png"); // no falla
});
