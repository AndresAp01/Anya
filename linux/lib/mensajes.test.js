const { test } = require("node:test");
const assert = require("node:assert/strict");
const { crearReceptor } = require("./mensajes");

const EVENTO = { tipo: "sesion", datos: { iniciada: true } };

function montar(titulo = "Uno · Artista") {
  const recibidos = [];
  const titulos = [];
  const reproductor = { aplicar: (json) => { recibidos.push(JSON.parse(json)); return titulo; } };
  return { recibidos, titulos, recibir: crearReceptor(reproductor, (t) => titulos.push(t)) };
}

test("un evento de Apple Music llega al núcleo y pone el título", () => {
  const { recibidos, titulos, recibir } = montar();
  assert.equal(recibir("https://music.apple.com/us/new", true, EVENTO), true);
  assert.deepEqual(recibidos, [EVENTO]);
  assert.deepEqual(titulos, ["Uno · Artista"]);
});

test("si el título no cambia, no se toca", () => {
  const { titulos, recibir } = montar(null);
  recibir("https://music.apple.com/", true, EVENTO);
  assert.deepEqual(titulos, []);
});

test("descarta lo que no viene del marco principal de Apple Music", () => {
  const { recibidos, recibir } = montar();
  assert.equal(recibir("https://idmsa.apple.com/", true, EVENTO), false);
  assert.equal(recibir("https://ejemplo.net/", true, EVENTO), false);
  assert.equal(recibir("http://music.apple.com/", true, EVENTO), false);
  assert.equal(recibir("https://music.apple.com/", false, EVENTO), false);
  assert.deepEqual(recibidos, []);
});

test("descarta lo que el núcleo no entiende", () => {
  const recibir = crearReceptor({ aplicar: () => { throw new Error("no es un evento"); } }, () => {});
  assert.equal(recibir("https://music.apple.com/", true, { tipo: "abrir_archivo" }), false);
});

test("avisa de cada evento aceptado, cambie o no el título", () => {
  let avisos = 0;
  const recibir = crearReceptor({ aplicar: () => null }, () => {}, () => avisos++);
  recibir("https://music.apple.com/", true, EVENTO);
  recibir("https://ejemplo.net/", true, EVENTO);
  assert.equal(avisos, 1);
});
