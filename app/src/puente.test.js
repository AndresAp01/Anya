// Ejecutar con: node --test app/src/puente.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const PUENTE = fs.readFileSync(path.join(__dirname, "puente.js"), "utf8");
const CANCION = {
  attributes: {
    name: "Uno", artistName: "Artista", albumName: "Álbum", durationInMillis: 200000,
    artwork: { url: "https://ejemplo/{w}x{h}.jpg" },
    url: "https://music.apple.com/us/album/x/1?i=2",
  },
};

// Imita lo que el puente usa de MusicKit: propiedades y eventos.
function reproductor(propiedades = {}) {
  const oyentes = {};
  return {
    isAuthorized: true, nowPlayingItem: null, playbackState: 0,
    currentPlaybackTime: 0, volume: 1, ...propiedades,
    addEventListener: (nombre, f) => { (oyentes[nombre] ??= []).push(f); },
    emitir(nombre, cambios = {}, dato) {
      Object.assign(this, cambios);
      for (const f of oyentes[nombre] ?? []) f(dato);
    },
  };
}

function abrir(mk, { host = "music.apple.com", enMarco = false } = {}) {
  const enviados = [];
  const relojes = new Map();
  const ventana = {
    location: { hostname: host },
    MusicKit: { getInstance: () => mk.actual },
    __TAURI_INTERNALS__: {
      invoke: (orden, { evento }) => {
        assert.equal(orden, "evento");
        enviados.push(JSON.parse(JSON.stringify(evento)));
        return Promise.resolve();
      },
    },
    setInterval: (f) => { relojes.set(relojes.size + 1, f); return relojes.size; },
    clearInterval: (id) => relojes.delete(id),
  };
  ventana.window = ventana;
  ventana.top = enMarco ? {} : ventana;
  vm.runInNewContext(PUENTE, ventana);
  return {
    ventana,
    enviados,
    relojes,
    avanzar: () => [...relojes.values()].forEach((f) => f()),
    vaciar: () => enviados.splice(0),
  };
}

function conectado(propiedades) {
  const mk = reproductor(propiedades);
  const p = abrir({ actual: mk });
  p.avanzar();
  return { mk, ...p };
}

test("cuenta el estado inicial al conectarse", () => {
  const { enviados } = conectado({ nowPlayingItem: CANCION, playbackState: 3, currentPlaybackTime: 12.7, volume: 0.5 });
  assert.deepEqual(enviados, [
    { tipo: "sesion", datos: { iniciada: true } },
    { tipo: "pista", datos: { titulo: "Uno", artista: "Artista", album: "Álbum", portada: "https://ejemplo/{w}x{h}.jpg", duracion: 200, url: "https://music.apple.com/us/album/x/1?i=2" } },
    { tipo: "estado", datos: "pausado" },
    { tipo: "posicion", datos: { segundos: 12 } },
    { tipo: "volumen", datos: 0.5 },
    { tipo: "aleatorio", datos: false },
    { tipo: "repetir", datos: "no" },
    { tipo: "cola", datos: [] },
  ]);
});

test("espera a que exista el reproductor y después deja de preguntar", () => {
  const mk = { actual: undefined };
  const p = abrir(mk);
  p.avanzar();
  assert.equal(p.enviados.length, 0);
  mk.actual = reproductor();
  p.avanzar();
  assert.equal(p.enviados.length, 8);
  assert.equal(p.relojes.size, 0);
});

test("traduce los estados de MusicKit", () => {
  const { mk, vaciar, enviados } = conectado();
  vaciar();
  for (const n of [1, 2, 9, 2, 3, 10]) mk.emitir("playbackStateDidChange", { playbackState: n });
  assert.deepEqual(enviados.map((e) => e.datos), ["cargando", "sonando", "cargando", "sonando", "pausado", "detenido"]);
});

test("avisa de la posición una vez por segundo", () => {
  const { mk, vaciar, enviados } = conectado();
  vaciar();
  for (const t of [0.2, 0.9, 1.1, 1.6, 2]) mk.emitir("playbackTimeDidChange", { currentPlaybackTime: t });
  assert.deepEqual(enviados.map((e) => e.datos.segundos), [1, 2]);
});

test("avisa de pista, sesión, volumen y errores", () => {
  const { mk, vaciar, enviados } = conectado({ nowPlayingItem: CANCION });
  vaciar();
  mk.emitir("nowPlayingItemDidChange", { nowPlayingItem: null });
  mk.emitir("authorizationStatusDidChange", { isAuthorized: false });
  mk.emitir("playbackVolumeDidChange", { volume: 0.3 });
  mk.emitir("mediaPlaybackError", {}, { errorCode: "CONTENT_RESTRICTED" });
  assert.deepEqual(enviados, [
    { tipo: "pista", datos: null },
    { tipo: "sesion", datos: { iniciada: false } },
    { tipo: "volumen", datos: 0.3 },
    { tipo: "error", datos: { codigo: "CONTENT_RESTRICTED" } },
  ]);
});

test("no hace nada fuera de la página principal de Apple Music", () => {
  for (const opciones of [{ host: "idmsa.apple.com" }, { enMarco: true }]) {
    const p = abrir({ actual: reproductor() }, opciones);
    p.avanzar();
    assert.equal(p.enviados.length, 0);
  }
});

test("cumple las órdenes con el reproductor de Apple", () => {
  const hecho = [];
  const p = abrir({ actual: reproductor({
    play: () => hecho.push("play"),
    pause: () => hecho.push("pause"),
    skipToNextItem: () => hecho.push("siguiente"),
    skipToPreviousItem: () => hecho.push("anterior"),
    seekToTime: (s) => hecho.push(`ir ${s}`),
  }) });
  assert.equal(p.ventana.__anyaOrden, undefined); // todavía no hay reproductor
  p.avanzar();
  for (const tipo of ["reproducir", "pausar", "siguiente", "anterior"]) p.ventana.__anyaOrden({ tipo });
  p.ventana.__anyaOrden({ tipo: "ir_a", datos: { segundos: 30 } });
  p.ventana.__anyaOrden({ tipo: "volumen", datos: { nivel: 0.4 } });
  assert.equal(p.ventana.MusicKit.getInstance().volume, 0.4);
  p.ventana.__anyaOrden({ tipo: "otra" });
  assert.deepEqual(hecho, ["play", "pause", "siguiente", "anterior", "ir 30"]);
});

test("avisa del aleatorio y lo cambia", () => {
  const { mk, ventana, vaciar, enviados } = conectado({ shuffleMode: 0 });
  vaciar();
  ventana.__anyaOrden({ tipo: "aleatorio", datos: { activo: true } });
  assert.equal(mk.shuffleMode, 1);
  mk.emitir("shuffleModeDidChange");
  assert.deepEqual(enviados, [{ tipo: "aleatorio", datos: true }]);
});

test("avisa de cómo repite y lo cambia", () => {
  const { mk, ventana, vaciar, enviados } = conectado({ repeatMode: 0 });
  vaciar();
  for (const [modo, numero] of [["una", 1], ["todo", 2], ["no", 0]]) {
    ventana.__anyaOrden({ tipo: "repetir", datos: { modo } });
    assert.equal(mk.repeatMode, numero);
    mk.emitir("repeatModeDidChange");
  }
  assert.deepEqual(enviados.map((e) => e.datos), ["una", "todo", "no"]);
});

const enCola = (name) => ({ attributes: { name, artistName: "A" } });

test("cuenta lo que viene después de la canción que suena y salta a ello", () => {
  const saltos = [];
  const items = ["Uno", "Dos", "Tres"].map(enCola);
  const { mk, ventana, vaciar, enviados } = conectado({
    queue: { items, position: 0 }, nowPlayingItemIndex: 0, changeToMediaAtIndex: (i) => saltos.push(i),
  });
  vaciar();
  mk.emitir("queuePositionDidChange", { nowPlayingItemIndex: 1 });
  assert.deepEqual(enviados, [{ tipo: "cola", datos: [{ indice: 2, titulo: "Tres", artista: "A" }] }]);
  ventana.__anyaOrden({ tipo: "ir_a_cola", datos: { indice: 2 } });
  assert.deepEqual(saltos, [2]);
});

test("de una cola muy larga solo cuenta las treinta siguientes", () => {
  const items = Array.from({ length: 100 }, (_, i) => enCola(`C${i}`));
  const { enviados } = conectado({ queue: { items, position: 4 }, nowPlayingItemIndex: 4 });
  const cola = enviados.find((e) => e.tipo === "cola").datos;
  assert.deepEqual([cola.length, cola[0].indice], [30, 5]);
});

test("una emisora en directo no se puede pausar: se detiene", () => {
  const hecho = [];
  const mk = { pause: () => hecho.push("pause"), stop: () => hecho.push("stop") };
  const { ventana } = conectado({ ...mk, nowPlayingItem: { ...CANCION, isLiveRadioStation: true } });
  ventana.__anyaOrden({ tipo: "pausar" });
  assert.deepEqual(hecho, ["stop"]);
});
