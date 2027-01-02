const { test } = require("node:test");
const assert = require("node:assert/strict");
const { recorrer } = require("./calentar");

function pagina() {
  const visitadas = [];
  let arriba = 0;
  const el = { scrollHeight: 3000, clientHeight: 1000, get scrollTop() { return arriba; }, set scrollTop(v) { arriba = v; visitadas.push(v); } };
  return { el, visitadas, doc: { querySelector: (s) => (s === "#scrollable-page" ? el : null) } };
}
const ya = () => Promise.resolve();

test("recorre la página dos veces y vuelve arriba", async () => {
  const { doc, visitadas } = pagina();
  await recorrer(doc, ya, () => false);
  assert.deepEqual(visitadas, [0, 1000, 2000, 0, 1000, 2000, 0]);
});

test("se detiene y vuelve arriba si se abre la ventana", async () => {
  const { doc, visitadas } = pagina();
  let pasos = 0;
  await recorrer(doc, ya, () => ++pasos > 2);
  assert.deepEqual(visitadas, [0, 1000, 0]);
});

test("no hace nada si la web cambió y no está la zona de scroll", async () => {
  await recorrer({ querySelector: () => null }, ya, () => false);
});
