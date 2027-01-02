const { test } = require("node:test");
const assert = require("node:assert/strict");
const { vigilar, crearFreno } = require("./vigilancia");

const contenidoFalso = () => {
  const c = { oyentes: {}, on: (n, f) => { c.oyentes[n] = f; }, setWindowOpenHandler: (f) => { c.abrir = f; } };
  return c;
};
const hija = (origen) => {
  const h = { destruida: false, destroy: () => { h.destruida = true; }, webContents: { opener: origen === null ? null : { origin: origen } } };
  return h;
};

test("una ventana abierta por un marco ajeno a Apple se destruye", () => {
  const c = contenidoFalso();
  vigilar(c, () => {});
  for (const origen of ["https://evil.test", "null", "http://music.apple.com"]) {
    const h = hija(origen);
    c.oyentes["did-create-window"](h);
    assert.equal(h.destruida, true, origen);
  }
});

test("las ventanas que abre Apple se quedan", () => {
  const c = contenidoFalso();
  vigilar(c, () => {});
  for (const origen of ["https://music.apple.com", "https://idmsa.apple.com", null]) {
    const h = hija(origen);
    c.oyentes["did-create-window"](h);
    assert.equal(h.destruida, false, String(origen));
  }
});

test("solo Apple y la página en blanco abren ventana dentro; lo demás sale al navegador", () => {
  const c = contenidoFalso();
  const fuera = [];
  vigilar(c, (u) => fuera.push(u));
  assert.deepEqual(c.abrir({ url: "about:blank" }), { action: "allow" });
  assert.deepEqual(c.abrir({ url: "https://idmsa.apple.com/" }), { action: "allow" });
  assert.deepEqual(c.abrir({ url: "https://evil.test/" }), { action: "deny" });
  assert.deepEqual(fuera, ["https://evil.test/"]);
});

test("una navegación principal fuera de Apple se bloquea", () => {
  const c = contenidoFalso();
  vigilar(c, () => {});
  let frenada = false;
  c.oyentes["will-navigate"]({ isMainFrame: true, url: "https://evil.test/", preventDefault: () => { frenada = true; } });
  assert.equal(frenada, true);
});

test("no deja abrir enlaces fuera en ráfaga", () => {
  let reloj = 5000;
  const abiertos = [];
  const abrir = crearFreno((u) => abiertos.push(u), 1000, () => reloj);
  abrir("a"); abrir("b"); reloj += 999; abrir("c"); reloj += 1; abrir("d");
  assert.deepEqual(abiertos, ["a", "d"]);
});
