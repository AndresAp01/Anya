const { test } = require("node:test");
const assert = require("node:assert/strict");
const { crearTemporizador } = require("./dormir");

function montar() {
  const hecho = [];
  const avisos = [];
  let pendiente;
  const t = crearTemporizador(() => hecho.push("pausar"), (d) => avisos.push(d), {
    ahora: () => 1000,
    poner: (f, ms) => { pendiente = { f, ms }; return pendiente; },
    quitar: (p) => { if (pendiente === p) pendiente = undefined; },
  });
  return { t, hecho, avisos, pendiente: () => pendiente };
}
const sonando = (titulo, posicion) => ({ posicion, pista: { titulo, artista: "A", duracion: 200 } });

test("pausa pasados los minutos y deja de estar puesto", () => {
  const { t, hecho, avisos, pendiente } = montar();
  t.poner(15);
  assert.equal(pendiente().ms, 900000);
  assert.deepEqual(t.actual(), { modo: 15, hasta: 901000 });
  pendiente().f();
  assert.deepEqual(hecho, ["pausar"]);
  assert.deepEqual(t.actual(), { modo: null, hasta: null });
  assert.equal(avisos.length, 2);
});

test("se puede quitar o cambiar sin que queden dos", () => {
  const { t, pendiente } = montar();
  t.poner(15);
  t.poner(30);
  assert.equal(pendiente().ms, 1800000);
  t.poner(null);
  assert.equal(pendiente(), undefined);
});

test("no acepta otros valores", () => {
  const { t, pendiente } = montar();
  for (const modo of [0, 7, "15", Infinity, {}]) t.poner(modo);
  assert.equal(pendiente(), undefined);
});

test("al terminar la canción pausa cuando empieza otra", () => {
  const { t, hecho } = montar();
  t.estado(sonando("Uno", 50));
  t.poner("cancion");
  t.estado(sonando("Uno", 51));
  assert.deepEqual(hecho, []);
  t.estado(sonando("Dos", 0));
  t.estado(sonando("Tres", 0));
  assert.deepEqual(hecho, ["pausar"]);
});

test("al terminar la canción también vale si se está repitiendo, pero no al retroceder", () => {
  const { t, hecho } = montar();
  t.estado(sonando("Uno", 100));
  t.poner("cancion");
  t.estado(sonando("Uno", 10));
  assert.deepEqual(hecho, []);
  t.estado(sonando("Uno", 198));
  t.estado(sonando("Uno", 0));
  assert.deepEqual(hecho, ["pausar"]);
});
