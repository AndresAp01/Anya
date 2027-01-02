const { test } = require("node:test");
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ejecutable = (ruta, texto) => { fs.mkdirSync(path.dirname(ruta), { recursive: true }); fs.writeFileSync(ruta, `#!/bin/sh\n${texto}\n`, { mode: 0o755 }); };

// Una copia de mentira del repositorio con un `npm` que hace lo que diga la prueba.
const montar = ({ npm, dist }) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "anya-instalar-"));
  const linux = path.join(base, "linux");
  const electron = path.join(linux, "node_modules", "electron");
  fs.mkdirSync(electron, { recursive: true });
  fs.copyFileSync(path.join(__dirname, "..", "instalar.sh"), path.join(linux, "instalar.sh"));
  fs.writeFileSync(path.join(linux, "package.json"),
    JSON.stringify({ devDependencies: { electron: "github:castlabs/electron-releases#v2.0.0+wvcus" } }));
  if (dist) {
    ejecutable(path.join(electron, "dist", "electron"), "exit 0");
    fs.writeFileSync(path.join(electron, "dist", "version"), dist);
  }
  fs.writeFileSync(path.join(electron, "install.js"), "");
  ejecutable(path.join(base, "bin", "npm"), `echo "$@" >> "${base}/llamadas"\n${npm}`);
  const correr = () => spawnSync("bash", [path.join(linux, "instalar.sh")], {
    encoding: "utf8",
    env: { ...process.env, PATH: `${path.join(base, "bin")}:${process.env.PATH}`, XDG_DATA_HOME: path.join(base, "datos") },
  });
  const llamadas = () => (fs.existsSync(`${base}/llamadas`) ? fs.readFileSync(`${base}/llamadas`, "utf8") : "");
  return { correr, llamadas, lanzador: path.join(base, "datos", "applications", "anya.desktop") };
};

test("si npm ci falla, se detiene y no añade nada al lanzador", () => {
  const m = montar({ npm: '[ "$1" = ci ] && exit 1; exit 0' });
  assert.notEqual(m.correr().status, 0);
  assert.equal(fs.existsSync(m.lanzador), false);
});

test("si la descarga no deja Electron, se detiene y lo dice", () => {
  const m = montar({ npm: "exit 0" });
  const r = m.correr();
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Electron/);
  assert.equal(fs.existsSync(m.lanzador), false);
});

test("un Electron de otra versión se vuelve a instalar", () => {
  const m = montar({ npm: "exit 0", dist: "1.0.0+wvcus" });
  m.correr();
  assert.match(m.llamadas(), /^ci/);
});

test("con el Electron correcto no se descarga nada", () => {
  const m = montar({ npm: "exit 0", dist: "2.0.0+wvcus" });
  assert.equal(m.correr().status, 0);
  assert.doesNotMatch(m.llamadas(), /ci/);
  assert.equal(fs.existsSync(m.lanzador), true);
});
