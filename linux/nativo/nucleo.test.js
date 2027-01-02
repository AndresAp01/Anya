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
