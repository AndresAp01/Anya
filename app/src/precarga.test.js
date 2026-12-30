// Ejecutar con: node --test app/src/precarga.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const PRECARGA = fs.readFileSync(path.join(__dirname, "precarga.js"), "utf8");
const CERTIFICADO = "https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/widevineCert";
const PERMISO = "https://play.music.apple.com/WebObjects/MZPlay.woa/wa/webPlayback";

function abrir({ host = "music.apple.com", enMarco = false, sinDrm = false } = {}) {
  const oyentes = {};
  const p = { retos: [], enlaces: [], avisos: [], ahora: 1000 };
  const escuchar = (nombre, f) => { oyentes[nombre] = f; };
  class Request {
    constructor(url, { method = "POST", body = "" } = {}) { Object.assign(this, { url, method, body }); }
    clone() { return new Request(this.url, this); }
    async text() { return this.body; }
  }
  const respuesta = (datos) => ({ ok: !p.caido, status: 200, json: async () => datos, clone: () => respuesta(datos) });
  p.pedidas = [];
  p.contestar = () => ({ songList: [{}] });
  const ventana = {
    Request,
    fetch: async (r) => { p.pedidas.push(r.body ?? r); return respuesta(p.contestar()); },
    location: { hostname: host },
    performance: { now: () => p.ahora },
    console: { warn: (...a) => p.avisos.push(a) },
    setTimeout: () => {},
    addEventListener: escuchar,
    navigator: {
      requestMediaKeySystemAccess: async () => {
        if (sinDrm) throw new Error("sin DRM");
        return { createMediaKeys: async () => ({
          createSession: () => ({ generateRequest: async (tipo, datos) => { p.retos.push([tipo, datos.length]); } }),
        }) };
      },
    },
    document: {
      addEventListener: escuchar,
      createElement: () => ({}),
      head: { append: (e) => p.enlaces.push(e) },
    },
  };
  ventana.window = ventana;
  ventana.top = enMarco ? {} : ventana;
  vm.runInNewContext(PRECARGA, ventana);
  p.oyentes = oyentes;
  p.pedir = (url) => ventana.fetch(url);
  p.permiso = (body, url = PERMISO) => ventana.fetch(new Request(url, { body })).then((r) => r.json());
  p.emitir = async (nombre) => { oyentes[nombre](); await new Promise(setImmediate); };
  return p;
}

test("enciende el DRM una vez, cuando la página ya cargó", async () => {
  const p = abrir();
  assert.equal(p.retos.length, 0);
  await p.emitir("load");
  assert.deepEqual(p.retos, [["cenc", 52]]); // 52 es el tamaño que declara la cabecera
});

test("si no hay DRM, avisa y la página sigue", async () => {
  const p = abrir({ sinDrm: true });
  await p.emitir("load");
  assert.equal(p.avisos.length, 1);
});

test("conecta al mover el ratón, sin repetir antes de 8 segundos", async () => {
  const p = abrir();
  await p.emitir("load");
  await p.emitir("pointerover");
  assert.equal(p.enlaces.length, 6);
  assert.ok(p.enlaces.every((e) => e.rel === "preconnect" && e.href.endsWith(".apple.com")));
  p.ahora += 7999;
  await p.emitir("pointerover");
  assert.equal(p.enlaces.length, 6);
  p.ahora += 1;
  await p.emitir("pointerover");
  assert.equal(p.enlaces.length, 12);
});

test("no hace nada fuera de Apple Music ni dentro de un marco", () => {
  for (const opciones of [{ host: "idmsa.apple.com" }, { enMarco: true }]) {
    assert.deepEqual(abrir(opciones).oyentes, {});
  }
});

test("reutiliza el permiso de la misma canción durante 10 minutos", async () => {
  const p = abrir();
  await Promise.all([p.permiso("uno"), p.permiso("uno"), p.permiso("dos")]);
  assert.deepEqual(await p.permiso("uno"), { songList: [{}] });
  assert.deepEqual(p.pedidas, ["uno", "dos"]);
  p.ahora += 10 * 60 * 1000;
  await p.permiso("uno");
  assert.deepEqual(p.pedidas, ["uno", "dos", "uno"]);
});

test("un rechazo de Apple o un fallo de red no se reutiliza", async () => {
  const p = abrir();
  p.contestar = () => ({ failureType: "3076" });
  assert.deepEqual(await p.permiso("uno"), { failureType: "3076" });
  p.contestar = () => { throw new Error("sin red"); };
  await assert.rejects(p.permiso("uno"), /sin red/);
  p.contestar = () => ({ songList: [{}] });
  await p.permiso("uno");
  assert.equal(p.pedidas.length, 3);
});

test("las demás peticiones, como la licencia, pasan sin tocar", async () => {
  const p = abrir();
  const licencia = PERMISO.replace("webPlayback", "acquireWebPlaybackLicense");
  await p.permiso("uno", licencia);
  await p.permiso("uno", licencia);
  assert.equal(p.pedidas.length, 2);
});

test("entrega el certificado adelantado y, si falló, deja pasar la petición", async () => {
  for (const caido of [false, true]) {
    const p = abrir();
    p.caido = caido;
    await p.emitir("load");
    p.caido = false;
    assert.equal((await p.pedir(`${CERTIFICADO}?t=1`)).ok, true);
    assert.deepEqual(p.pedidas, caido ? [CERTIFICADO, `${CERTIFICADO}?t=1`] : [CERTIFICADO]);
  }
});
