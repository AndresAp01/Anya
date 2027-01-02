// Lo que la web cuenta llega aquí antes que al núcleo. Solo se acepta del marco principal de
// Apple Music, como hace `capabilities/web-de-apple.json` en Windows.

const crearReceptor = (reproductor, ponerTitulo, alCambiar = () => {}) => (urlDelMarco, esMarcoPrincipal, evento) => {
  const url = URL.parse(urlDelMarco);
  if (!esMarcoPrincipal || url?.origin !== "https://music.apple.com") return false;
  let titulo;
  try {
    titulo = reproductor.aplicar(JSON.stringify(evento));
  } catch {
    return false;
  }
  if (titulo !== null) ponerTitulo(titulo);
  alCambiar();
  return true;
};

module.exports = { crearReceptor };
