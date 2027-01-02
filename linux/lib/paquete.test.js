const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const poner = (ruta, texto = "", modo = 0o644) => { fs.mkdirSync(path.dirname(ruta), { recursive: true }); fs.writeFileSync(ruta, texto, { mode: modo }); };

// Un paquete de mentira, ya descomprimido, y un sistema con el aislamiento que diga la prueba.
const montar = ({ restringido = false, completo = true } = {}) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "anya paquete "));
  const origen = path.join(base, "descarga");
  poner(path.join(origen, "instalar.sh"), fs.readFileSync(path.join(__dirname, "..", "paquete", "instalar.sh")), 0o755);
  poner(path.join(origen, "electron", "electron"), "#!/bin/sh\n", 0o755);
  if (completo) poner(path.join(origen, "linux", "nucleo.node"));
  const nucleo = path.join(base, "sys");
  poner(path.join(nucleo, "apparmor_restrict_unprivileged_userns"), restringido ? "1\n" : "0\n");
  const datos = path.join(base, "datos");
  const correr = () => spawnSync("bash", [path.join(origen, "instalar.sh")], {
    encoding: "utf8", env: { ...process.env, XDG_DATA_HOME: datos, ANYA_SYS_KERNEL: nucleo },
  });
  return { correr, datos, destino: path.join(datos, "anya-app"), lanzador: path.join(datos, "applications", "anya.desktop") };
};

test("copia Anya a su carpeta y la añade al lanzador", () => {
  const m = montar();
  const r = m.correr();
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(m.destino, "linux", "nucleo.node")));
  assert.ok(fs.readFileSync(m.lanzador, "utf8").includes(`Exec="${m.destino}/electron/electron" "${m.destino}/linux"`));
  assert.doesNotMatch(r.stdout, /sudo/);
});

test("instalar encima sustituye la versión anterior entera", () => {
  const m = montar();
  m.correr();
  poner(path.join(m.destino, "sobra"));
  assert.equal(m.correr().status, 0);
  assert.equal(fs.existsSync(path.join(m.destino, "sobra")), false);
});

test("no borra una carpeta que no es de Anya", () => {
  const m = montar();
  poner(path.join(m.destino, "cosas.txt"), "mías");
  assert.notEqual(m.correr().status, 0);
  assert.equal(fs.readFileSync(path.join(m.destino, "cosas.txt"), "utf8"), "mías");
});

test("con un paquete incompleto no toca nada", () => {
  const m = montar({ completo: false });
  assert.notEqual(m.correr().status, 0);
  assert.equal(fs.existsSync(m.destino), false);
});

test("si el sistema restringe el aislamiento, dice cómo arreglarlo sin desactivarlo", () => {
  const m = montar({ restringido: true });
  const r = m.correr();
  assert.equal(r.status, 0);
  assert.match(r.stdout, /sudo chmod 4755 ".*chrome-sandbox"/);
  assert.doesNotMatch(r.stdout + fs.readFileSync(m.lanzador, "utf8"), /no-sandbox/);
});
