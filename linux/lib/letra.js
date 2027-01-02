// Letras de LRCLIB (https://lrclib.net). Solo se consulta con la letra abierta y solo se envían
// título, artista, álbum y duración.

const API = "https://lrclib.net/api";
const CABECERAS = { "User-Agent": "Anya/0.1.0" };
const MAXIMO = 400; // líneas; una letra más larga no es una canción
// La letra la puede publicar cualquiera: ni el texto ni cada línea pueden ser desmesurados.
const TEXTO = 200000;
const LINEA = 300;

const leerLrc = (texto) => texto.slice(0, TEXTO).split("\n").flatMap((fila) => {
  const [, marcas, linea] = fila.match(/^((?:\[\d+:\d+(?:\.\d+)?\])+)(.*)$/) ?? [];
  if (!marcas) return [];
  return [...marcas.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
    .map(([, m, s]) => ({ t: Number(m) * 60 + Number(s), linea: linea.trim().slice(0, LINEA) }));
}).sort((a, b) => a.t - b.t).slice(0, MAXIMO);

const interpretar = (dato) => {
  if (dato?.syncedLyrics) {
    const lineas = leerLrc(dato.syncedLyrics);
    if (lineas.length) return { tipo: "sincronizada", lineas };
  }
  if (dato?.plainLyrics) {
    return { tipo: "plana", lineas: dato.plainLyrics.slice(0, TEXTO).split("\n").slice(0, MAXIMO).map((linea) => ({ linea: linea.slice(0, LINEA) })) };
  }
  return { tipo: dato?.instrumental ? "instrumental" : "no-hay" };
};

const claveDe = (pista) => JSON.stringify([pista.titulo, pista.artista, pista.album, Math.round(pista.duracion)]);

const crearBuscador = (pedir = fetch) => {
  const halladas = new Map();

  const consultar = async (ruta, datos) => {
    const r = await pedir(`${API}/${ruta}?${new URLSearchParams(datos)}`,
      { headers: CABECERAS, signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`LRCLIB: ${r.status}`);
    return r.json();
  };

  const preguntar = async ({ titulo, artista, album, duracion }) => {
    const datos = { track_name: titulo, artist_name: artista };
    const exacta = await consultar("get",
      { ...datos, ...(album && { album_name: album }), ...(duracion > 0 && { duration: Math.round(duracion) }) });
    if (exacta) return interpretar(exacta);
    const parecidas = (await consultar("search", datos) ?? [])
      .filter((x) => !(duracion > 0) || Math.abs(x.duration - duracion) <= 3);
    return interpretar(parecidas.find((x) => x.syncedLyrics) ?? parecidas.find((x) => x.plainLyrics) ?? parecidas[0]);
  };

  return async (pista) => {
    const clave = claveDe(pista);
    if (halladas.has(clave)) return halladas.get(clave);
    try {
      const letra = await preguntar(pista);
      halladas.set(clave, letra);
      if (halladas.size > 50) halladas.delete(halladas.keys().next().value);
      return letra;
    } catch {
      return { tipo: "error" };
    }
  };
};

// Decide cuándo buscar: solo con la letra abierta y una vez por canción.
const crearSeguidor = (buscar, enviar) => {
  let abierta = false;
  let pista = null;
  let pedida; // la canción de la que ya se envió o se espera la letra

  const revisar = async () => {
    if (!abierta) return;
    const clave = pista ? claveDe(pista) : null;
    if (clave === pedida) return;
    pedida = clave;
    if (!pista) return enviar({ tipo: "nada" });
    enviar({ tipo: "cargando" });
    const letra = await buscar(pista);
    if (abierta && pedida === clave) enviar(letra);
  };

  return {
    abrir(si) {
      abierta = si;
      pedida = undefined;
      revisar();
    },
    pista(nueva) {
      pista = nueva;
      revisar();
    },
  };
};

module.exports = { leerLrc, crearBuscador, crearSeguidor };
