const { test } = require("node:test");
const assert = require("node:assert/strict");
const net = require("node:net");
const os = require("node:os");
const fs = require("node:fs");
const path = require("node:path");
const { alRecargar } = require("./hyprland");

test("avisa cada vez que Hyprland recarga su configuración, aunque llegue a trozos", async () => {
  const ruta = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "anya-")), "s2.sock");
  let cliente;
  const servidor = net.createServer((c) => { cliente = c; });
  await new Promise((ok) => servidor.listen(ruta, ok));
  let avisos = 0;
  const dejar = alRecargar(() => avisos++, ruta);
  const pausa = () => new Promise((ok) => setTimeout(ok, 30));
  await pausa();
  cliente.write("activewindow>>a,configreloaded\nconfigrel");
  await pausa();
  assert.equal(avisos, 0);
  cliente.write("oaded>>\nworkspace>>1\nconfigreloaded>>\n");
  await pausa();
  assert.equal(avisos, 2);
  dejar();
  servidor.close();
});

test("sin Hyprland no hace nada", () => {
  alRecargar(() => {}, null)();
  alRecargar(() => {}, "/no/existe.sock")();
});
