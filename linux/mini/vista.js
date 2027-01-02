// Qué enseña el minirreproductor con cada estado de `nucleo`. Lo usan la ventana y las pruebas,
// así que no toca el DOM.
(() => {
  const portadaDeApple = (plantilla) => {
    if (!plantilla) return null;
    const url = URL.parse(plantilla.replace("{w}", "640").replace("{h}", "640").replace("{f}", "jpg"));
    return url?.protocol === "https:" && url.hostname.endsWith(".mzstatic.com") ? url.href : null;
  };

  const vista = ({ sesion_iniciada, pista, estado, posicion, volumen, aleatorio, repetir, cola }) => ({
    titulo: pista?.titulo ?? (sesion_iniciada === false ? "Inicia sesión en Anya" : "Nada sonando"),
    artista: pista?.artista ?? "",
    album: pista?.album ?? "",
    portada: portadaDeApple(pista?.portada),
    sonando: estado === "sonando" || estado === "cargando",
    cargando: estado === "cargando",
    enVivo: !!pista && !(pista.duracion > 0), // las radios no dicen cuánto duran
    posicion: pista ? posicion : 0,
    duracion: pista?.duracion ?? 0,
    activa: !!pista,
    volumen: volumen ?? null,
    aleatorio: aleatorio === true,
    repetir: repetir ?? "no",
    cola: cola ?? [],
    compartible: !!pista?.url,
  });

  const reloj = (segundos) => {
    const s = Math.floor(segundos);
    const horas = Math.floor(s / 3600);
    const minutos = Math.floor(s / 60) % 60;
    const dos = (n) => String(n).padStart(2, "0");
    return horas ? `${horas}:${dos(minutos)}:${dos(s % 60)}` : `${minutos}:${dos(s % 60)}`;
  };

  // Arrastre de la barra. Chromium no avisa de un cambio si se suelta donde estaba, así que
  // soltar y cambiar van por separado; y el salto solo vale para la canción donde empezó.
  const crearArrastre = (saltar) => {
    let activo = false;
    let origen;
    return {
      get activo() { return activo; },
      mover(cancion) {
        if (!activo) origen = cancion;
        activo = true;
      },
      soltar() { activo = false; },
      cambiar(segundos, cancion) {
        activo = false;
        if (cancion === origen) saltar(segundos);
      },
    };
  };

  // Los avisos llegan en segundos enteros; entre uno y otro se cuenta el tiempo, sin pasar del
  // siguiente.
  const tiempoEstimado = (posicion, desde, ahora, sonando) =>
    posicion + (sonando ? Math.min(1, (ahora - desde) / 1000) : 0);

  const lineaActual = (lineas, segundos) => lineas.findLastIndex((l) => l.t <= segundos);

  // Cinco puntos por paso, sin arrastrar los decimales de la suma.
  const subirVolumen = (nivel, pasos) => Math.min(1, Math.max(0, Math.round(nivel * 20 + pasos) / 20));

  const siguienteRepeticion = (modo) => ({ no: "todo", todo: "una", una: "no" })[modo];

  // Un ratón manda saltos grandes, uno por muesca; un panel táctil, muchos pequeños. Devuelve el
  // paso de volumen que toca: 1, -1 o 0.
  const crearRueda = () => {
    let acumulado = 0;
    return (delta) => {
      if (Math.sign(delta) !== Math.sign(acumulado)) acumulado = 0;
      acumulado += delta;
      if (Math.abs(acumulado) < 50) return 0;
      const paso = acumulado < 0 ? 1 : -1;
      acumulado = 0;
      return paso;
    };
  };

  // Para el oleaje de la letra: palabras (que no se parten al cambiar de renglón) hechas de letras.
  // En las escrituras que unen las letras, la palabra entera va junta.
  const UNIDAS = /[\p{Script=Arabic}\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Thai}]/u;
  const letras = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const trocear = (linea) => linea.split(/(\s+)/).filter(Boolean).map((trozo) => {
    if (/^\s+$/.test(trozo)) return trozo;
    return UNIDAS.test(trozo) ? [trozo] : [...letras.segment(trozo)].map((l) => l.segment);
  });

  const api = { trocear, crearRueda, vista, reloj, crearArrastre, tiempoEstimado, lineaActual, subirVolumen, siguienteRepeticion };
  if (typeof module === "object") module.exports = api;
  else Object.assign(window, api);
})();
