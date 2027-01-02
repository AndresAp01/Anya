const { test } = require("node:test");
const assert = require("node:assert/strict");
const { leerLrc, crearBuscador, crearSeguidor } = require("./letra");

test("lee las líneas con su segundo, en orden", () => {
  const lrc = "[ar:Alguien]\n[00:12.50] Uno\n[01:02.00][00:20.00]Coro\n[00:30.00]\nsin marca";
  assert.deepEqual(leerLrc(lrc), [
    { t: 12.5, linea: "Uno" }, { t: 20, linea: "Coro" }, { t: 30, linea: "" }, { t: 62, linea: "Coro" },
  ]);
});

const PISTA = { titulo: "Uno", artista: "Artista", album: "Disco", duracion: 200.4 };
const respuesta = (status, cuerpo) => ({ ok: status === 200, status, json: async () => cuerpo });

function montar(...respuestas) {
  const pedidas = [];
  const pedir = async (url) => {
    pedidas.push(new URL(url));
    const r = respuestas.shift();
    if (r instanceof Error) throw r;
    return r;
  };
  return { pedidas, buscar: crearBuscador(pedir) };
}

test("pide solo título, artista, álbum y duración, y guarda lo hallado", async () => {
  const { pedidas, buscar } = montar(respuesta(200, { syncedLyrics: "[00:01.00]Hola" }));
  const letra = { tipo: "sincronizada", lineas: [{ t: 1, linea: "Hola" }] };
  assert.deepEqual(await buscar(PISTA), letra);
  assert.deepEqual(await buscar(PISTA), letra);
  assert.equal(pedidas.length, 1);
  assert.equal(pedidas[0].origin + pedidas[0].pathname, "https://lrclib.net/api/get");
  assert.deepEqual(Object.fromEntries(pedidas[0].searchParams), { track_name: "Uno", artist_name: "Artista", album_name: "Disco", duration: "200" });
});

test("sin coincidencia exacta busca una de duración parecida", async () => {
  const { buscar } = montar(respuesta(404, {}), respuesta(200, [
    { duration: 300, syncedLyrics: "[00:01.00]Otra versión" },
    { duration: 201, plainLyrics: "plana" },
    { duration: 202, syncedLyrics: "[00:02.00]Buena" },
  ]));
  assert.deepEqual(await buscar(PISTA), { tipo: "sincronizada", lineas: [{ t: 2, linea: "Buena" }] });
});

test("distingue letra sin sincronizar, instrumental y que no hay", async () => {
  assert.deepEqual(await montar(respuesta(200, { plainLyrics: "a\nb" })).buscar(PISTA), { tipo: "plana", lineas: [{ linea: "a" }, { linea: "b" }] });
  assert.deepEqual(await montar(respuesta(200, { instrumental: true })).buscar(PISTA), { tipo: "instrumental" });
  assert.deepEqual(await montar(respuesta(404, {}), respuesta(200, [])).buscar(PISTA), { tipo: "no-hay" });
});

test("un fallo no se guarda y el siguiente intento vuelve a pedir", async () => {
  const { buscar, pedidas } = montar(new Error("sin red"), respuesta(429, {}), respuesta(200, { instrumental: true }));
  assert.deepEqual(await buscar(PISTA), { tipo: "error" });
  assert.deepEqual(await buscar(PISTA), { tipo: "error" });
  assert.deepEqual(await buscar(PISTA), { tipo: "instrumental" });
  assert.equal(pedidas.length, 3);
});

function seguir() {
  const pedidas = [];
  const enviado = [];
  const pendientes = [];
  const seguidor = crearSeguidor(
    (pista) => { pedidas.push(pista.titulo); return new Promise((ok) => pendientes.push(ok)); },
    (letra) => enviado.push(letra.tipo));
  return { seguidor, pedidas, enviado, pendientes };
}

test("no consulta nada con la letra cerrada", () => {
  const { seguidor, pedidas } = seguir();
  seguidor.pista(PISTA);
  assert.deepEqual(pedidas, []);
});

test("al abrir consulta una vez por canción e ignora la respuesta de la anterior", async () => {
  const { seguidor, pedidas, enviado, pendientes } = seguir();
  seguidor.pista(PISTA);
  seguidor.abrir(true);
  seguidor.pista(PISTA);
  seguidor.pista({ ...PISTA, titulo: "Dos" });
  pendientes[0]({ tipo: "sincronizada" });
  pendientes[1]({ tipo: "no-hay" });
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(pedidas, ["Uno", "Dos"]);
  assert.deepEqual(enviado, ["cargando", "cargando", "no-hay"]);
});

test("una línea desmesurada se recorta: la letra la escribe cualquiera", async () => {
  const buscar = crearBuscador(async () => ({ ok: true, status: 200, json: async () => ({ syncedLyrics: `[00:01.00] ${"a".repeat(100000)}` }) }));
  const letra = await buscar({ titulo: "t", artista: "a", album: "", duracion: 10 });
  assert.equal(letra.lineas[0].linea.length, 300);
  const plana = await crearBuscador(async () => ({ ok: true, status: 200, json: async () => ({ plainLyrics: "b".repeat(100000) }) }))(
    { titulo: "t", artista: "a", album: "", duracion: 10 });
  assert.equal(plana.lineas[0].linea.length, 300);
});
