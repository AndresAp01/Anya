// Qué enseña el minirreproductor con cada estado de `nucleo`. Lo usan la ventana y las pruebas,
// así que no toca el DOM.
(() => {
  const portadaDeApple = (plantilla) => {
    if (!plantilla) return null;
    const url = URL.parse(plantilla.replace("{w}", "160").replace("{h}", "160").replace("{f}", "jpg"));
    return url?.protocol === "https:" && url.hostname.endsWith(".mzstatic.com") ? url.href : null;
  };

  const vista = ({ sesion_iniciada, pista, estado, posicion }) => ({
    titulo: pista?.titulo ?? (sesion_iniciada === false ? "Inicia sesión en Anya" : "Nada sonando"),
    artista: pista?.artista ?? "",
    portada: portadaDeApple(pista?.portada),
    sonando: estado === "sonando" || estado === "cargando",
    posicion: pista ? posicion : 0,
    duracion: pista?.duracion ?? 0,
    activa: !!pista,
  });

  const reloj = (segundos) => {
    const s = Math.floor(segundos);
    const horas = Math.floor(s / 3600);
    const minutos = Math.floor(s / 60) % 60;
    const dos = (n) => String(n).padStart(2, "0");
    return horas ? `${horas}:${dos(minutos)}:${dos(s % 60)}` : `${minutos}:${dos(s % 60)}`;
  };

  if (typeof module === "object") module.exports = { vista, reloj };
  else Object.assign(window, { vista, reloj });
})();
