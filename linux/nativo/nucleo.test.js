const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Reproductor } = require("../nucleo.node");

test("devuelve el título solo cuando cambia", () => {
  const r = new Reproductor();
  const pista = JSON.stringify({ tipo: "pista", datos: { titulo: "Uno", artista: "Artista", album: "Álbum", portada: null, duracion: 200 } });
  assert.equal(r.aplicar(pista), "Uno · Artista");
  assert.equal(r.aplicar(pista), null);
  assert.equal(r.aplicar('{"tipo":"posicion","datos":{"segundos":5}}'), null);
});

test("rechaza lo que no es un evento", () => {
  assert.throws(() => new Reproductor().aplicar('{"tipo":"abrir_archivo","datos":"/"}'));
});

test("cuenta su estado y filtra las órdenes", () => {
  const r = new Reproductor();
  r.aplicar('{"tipo":"estado","datos":"sonando"}');
  assert.equal(JSON.parse(r.estado()).estado, "sonando");
  assert.deepEqual(JSON.parse(r.orden('{"tipo":"pausar"}')), { tipo: "pausar" });
  assert.equal(r.orden('{"tipo":"ir_a","datos":{"segundos":5}}'), null);
  assert.equal(r.orden('{"tipo":"abrir_archivo"}'), null);
});
