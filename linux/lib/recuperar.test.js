const { test } = require("node:test");
const assert = require("node:assert/strict");
const { crearRecuperador } = require("./recuperar");

function montar() {
  let recargas = 0;
  let reloj = 0;
  const recuperar = crearRecuperador(() => recargas++, () => reloj);
  return { recuperar, recargas: () => recargas, pasar: (ms) => { reloj += ms; } };
}

test("si la web se cae, se vuelve a cargar", () => {
  const { recuperar, recargas } = montar();
  recuperar("crashed");
  recuperar("oom");
  assert.equal(recargas(), 2);
});

test("un final normal no recarga", () => {
  const { recuperar, recargas } = montar();
  recuperar("clean-exit");
  assert.equal(recargas(), 0);
});

test("no recarga sin fin si se cae una y otra vez", () => {
  const { recuperar, recargas, pasar } = montar();
  for (let i = 0; i < 10; i++) recuperar("crashed");
  assert.equal(recargas(), 3);
  pasar(60_001);
  recuperar("crashed");
  assert.equal(recargas(), 4);
});
