// Quita esperas al poner una canción: enciende el DRM y conecta con los servidores de audio antes
// de la primera pulsación, y evita que la web pida dos veces el permiso de una misma canción.
// No lee el token y no toca el reproductor. Su única petición propia es un certificado público.
(() => {
  if (window.top !== window || location.hostname !== "music.apple.com") return;

  // Petición de licencia de Widevine para una clave inventada (16 ceros). Se queda en este PC:
  // solo sirve para que Windows cargue el DRM.
  const CLAVE_VACIA = new Uint8Array([
    0, 0, 0, 52, 112, 115, 115, 104, 0, 0, 0, 0,
    237, 239, 139, 169, 121, 214, 74, 206, 163, 200, 39, 220, 213, 29, 33, 237,
    0, 0, 0, 20, 8, 1, 18, 16, ...new Array(16).fill(0),
  ]);

  let claves; // mientras exista, Windows no descarga el DRM
  const encenderDrm = async () => {
    // Las mismas opciones que usa MusicKit.
    const acceso = await navigator.requestMediaKeySystemAccess("com.widevine.alpha", [{
      initDataTypes: ["cenc", "keyids"],
      audioCapabilities: [{ contentType: 'audio/mp4;codecs="mp4a.40.2"' }],
      distinctiveIdentifier: "optional",
      persistentState: "required",
    }]);
    claves = await acceso.createMediaKeys();
    await claves.createSession().generateRequest("cenc", CLAVE_VACIA);
  };

  // Permiso de la canción, licencia y audio. El navegador cierra las conexiones sin uso, así
  // que se repiten cuando el ratón se mueve por la página, como mucho cada 8 segundos.
  const SERVIDORES = ["play.music.apple.com", "play.itunes.apple.com", "aod-ssl.itunes.apple.com"];
  const ESPERA = 8000;
  let ultima = -Infinity;
  const conectar = () => {
    if (performance.now() - ultima < ESPERA) return;
    ultima = performance.now();
    for (const servidor of SERVIDORES) {
      // Con y sin cookies son conexiones distintas y la web usa las dos.
      for (const modo of ["anonymous", "use-credentials"]) {
        const enlace = document.createElement("link");
        enlace.rel = "preconnect";
        enlace.href = `https://${servidor}`;
        enlace.crossOrigin = modo;
        document.head.append(enlace);
        setTimeout(() => enlace.remove(), ESPERA);
      }
    }
  };

  // Al pasar de canción, la web vuelve a pedir el permiso que ya pidió al prepararla y espera la
  // respuesta. Se le devuelve la que ya tiene. Solo dice dónde está el audio: la licencia para
  // descifrarlo se sigue pidiendo a Apple cada vez.
  const PERMISO = "https://play.music.apple.com/WebObjects/MZPlay.woa/wa/webPlayback";
  const VIGENCIA = 10 * 60 * 1000;
  const permisos = new Map(); // cuerpo de la petición -> { caduca, respuesta }
  const fetchOriginal = window.fetch;
  const pedirPermiso = async (peticion, opciones) => {
    const cuerpo = await peticion.clone().text();
    const guardado = permisos.get(cuerpo);
    if (guardado && performance.now() < guardado.caduca) return (await guardado.respuesta).clone();
    const respuesta = fetchOriginal.call(window, peticion, opciones);
    permisos.set(cuerpo, { caduca: performance.now() + VIGENCIA, respuesta });
    // Un rechazo no se guarda: el siguiente intento tiene que llegar a Apple.
    const valida = await respuesta
      .then(async (r) => r.ok && (await r.clone().json()).songList?.length > 0)
      .catch(() => false);
    if (!valida) permisos.delete(cuerpo);
    return (await respuesta).clone();
  };

  // Certificado público de Widevine, igual para todas las canciones. La web lo pide al pulsar.
  const CERTIFICADO = "https://play.itunes.apple.com/WebObjects/MZPlay.woa/wa/widevineCert";
  let certificado;
  const pedirCertificado = () => fetchOriginal.call(window, CERTIFICADO).then((r) => {
    if (!r.ok) throw new Error(`certificado: ${r.status}`);
    return r;
  });

  window.fetch = function (peticion, opciones) {
    if (certificado && String(peticion).startsWith(`${CERTIFICADO}?`)) {
      return certificado.then((r) => r.clone(), () => fetchOriginal.apply(this, arguments));
    }
    const esPermiso = peticion instanceof Request && !opciones?.body
      && peticion.method === "POST" && peticion.url === PERMISO;
    return esPermiso ? pedirPermiso(peticion, opciones) : fetchOriginal.apply(this, arguments);
  };

  window.addEventListener("load", () => {
    certificado = pedirCertificado();
    certificado.catch(() => {}); // si falla, la web lo pide como siempre
    encenderDrm().catch((e) => console.warn("Anya no pudo adelantar el DRM", e));
    document.addEventListener("pointerover", conectar, { passive: true });
  }, { once: true });
})();
