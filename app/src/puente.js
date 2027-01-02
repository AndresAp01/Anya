// Cuenta a Rust lo que hace el reproductor web de Apple Music y le pasa las órdenes. No modifica
// la página, no lee el token y no hace peticiones propias. Los mensajes son los de `Evento` y
// `Orden`, en `nucleo`.
(() => {
  if (window.top !== window || location.hostname !== "music.apple.com") return;

  // Números de MusicKit.PlaybackStates. Los que faltan son formas de estar detenido.
  const ESTADOS = {
    1: "cargando", 2: "sonando", 3: "pausado",
    6: "cargando", 8: "cargando", 9: "cargando", // buscando, esperando y sin datos
  };

  // En el orden de MusicKit.PlayerRepeatMode.
  const REPETIR = ["no", "una", "todo"];

  const ultimos = {};
  const enviar = (tipo, datos) => {
    const clave = JSON.stringify(datos);
    if (ultimos[tipo] === clave) return;
    ultimos[tipo] = clave;
    window.__TAURI_INTERNALS__.invoke("evento", { evento: { tipo, datos } })
      .catch((e) => console.error("Anya no aceptó el mensaje", tipo, e));
  };

  const leerPista = (atributos) => atributos ? {
    titulo: atributos.name ?? "",
    artista: atributos.artistName ?? "",
    album: atributos.albumName ?? "",
    portada: atributos.artwork?.url ?? null,
    duracion: (Number(atributos.durationInMillis) || 0) / 1000,
    url: atributos.url ?? null,
  } : null;

  // Lo que viene después de la canción que suena. Treinta bastan y el mensaje no crece sin límite.
  const leerCola = (mk) => {
    const desde = (mk.nowPlayingItemIndex ?? mk.queue?.position ?? -1) + 1;
    return (mk.queue?.items ?? []).slice(desde, desde + 30).map((item, i) => ({
      indice: desde + i,
      titulo: item.attributes?.name ?? "",
      artista: item.attributes?.artistName ?? "",
    }));
  };

  // Las órdenes de `nucleo` (`Orden`), con las mismas funciones que usan los botones de la web.
  const ORDENES = {
    reproducir: (mk) => mk.play(),
    // Las emisoras en directo no admiten pausa.
    pausar: (mk) => (mk.nowPlayingItem?.isLiveRadioStation ? mk.stop() : mk.pause()),
    siguiente: (mk) => mk.skipToNextItem(),
    anterior: (mk) => mk.skipToPreviousItem(),
    ir_a: (mk, { segundos }) => mk.seekToTime(segundos),
    ir_a_cola: (mk, { indice }) => mk.changeToMediaAtIndex(indice),
    volumen: (mk, { nivel }) => { mk.volume = nivel; },
    aleatorio: (mk, { activo }) => { mk.shuffleMode = activo ? 1 : 0; },
    repetir: (mk, { modo }) => { mk.repeatMode = REPETIR.indexOf(modo); },
  };

  const conectar = (mk) => {
    window.__anyaOrden = ({ tipo, datos }) => ORDENES[tipo]?.(mk, datos);
    const avisos = {
      authorizationStatusDidChange: () => enviar("sesion", { iniciada: !!mk.isAuthorized }),
      nowPlayingItemDidChange: () => enviar("pista", leerPista(mk.nowPlayingItem?.attributes)),
      playbackStateDidChange: () => enviar("estado", ESTADOS[mk.playbackState] ?? "detenido"),
      playbackTimeDidChange: () =>
        enviar("posicion", { segundos: Math.floor(Number(mk.currentPlaybackTime) || 0) }),
      playbackVolumeDidChange: () => enviar("volumen", Number(mk.volume)),
      shuffleModeDidChange: () => enviar("aleatorio", mk.shuffleMode === 1),
      repeatModeDidChange: () => enviar("repetir", REPETIR[mk.repeatMode] ?? "no"),
    };
    for (const [nombre, avisar] of Object.entries(avisos)) {
      mk.addEventListener(nombre, avisar);
      avisar();
    }
    const avisarCola = () => enviar("cola", leerCola(mk));
    for (const nombre of ["queueItemsDidChange", "queuePositionDidChange", "nowPlayingItemDidChange", "shuffleModeDidChange"]) {
      mk.addEventListener(nombre, avisarCola);
    }
    avisarCola();
    mk.addEventListener("mediaPlaybackError", (e) => {
      const error = e?.error ?? e;
      delete ultimos.error; // el mismo error puede repetirse
      enviar("error", { codigo: String(error?.errorCode ?? error?.name ?? "desconocido") });
    });
  };

  // La web crea el reproductor un poco después de cargar. Solo se pregunta hasta que aparece.
  const reloj = setInterval(() => {
    let mk;
    try { mk = window.MusicKit?.getInstance?.(); } catch { /* aún no está configurado */ }
    if (!mk) return;
    clearInterval(reloj);
    conectar(mk);
  }, 250);
})();
