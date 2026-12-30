// Observa el reproductor web de Apple Music y avisa a Rust. No modifica nada.
(() => {
  if (window.top !== window || location.hostname !== "music.apple.com") return;
  const enviar = (m) => window.ipc.postMessage(JSON.stringify(m));

  const probarDrm = async (sistema) => {
    try {
      const acceso = await navigator.requestMediaKeySystemAccess(sistema, [{
        initDataTypes: ["cenc", "keyids"],
        audioCapabilities: [{ contentType: 'audio/mp4; codecs="mp4a.40.2"' }],
      }]);
      await acceso.createMediaKeys();
      return true;
    } catch { return false; }
  };
  (async () => enviar({
    tipo: "drm",
    widevine: await probarDrm("com.widevine.alpha"),
    playready: await probarDrm("com.microsoft.playready.recommendation"),
  }))();

  let conectado = false;
  let anterior = "";
  setInterval(() => {
    let mk;
    try { mk = window.MusicKit?.getInstance?.(); } catch { return; }
    if (!mk) return;
    if (!conectado) {
      conectado = true;
      mk.addEventListener("mediaPlaybackError", (e) => {
        const err = e?.error ?? e;
        enviar({ tipo: "error", codigo: String(err?.errorCode ?? err?.name ?? "desconocido") });
      });
    }
    const pista = mk.nowPlayingItem;
    const mensaje = {
      tipo: "estado",
      autorizado: !!mk.isAuthorized,
      titulo: pista?.attributes?.name ?? null,
      posicion: Number(mk.currentPlaybackTime) || 0,
      duracion: Number(mk.currentPlaybackDuration) || 0,
      catalogo: (Number(pista?.attributes?.durationInMillis) || 0) / 1000,
    };
    const clave = JSON.stringify(mensaje);
    if (clave !== anterior) { anterior = clave; enviar(mensaje); }
  }, 1000);
})();
