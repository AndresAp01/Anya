// Qué direcciones se abren dentro de Anya y cuáles en el navegador. Mismas reglas que
// `app/src/navegacion.rs` en Windows.

const leer = (url) => URL.parse(url);

const esDeApple = (url) => {
  const u = leer(url);
  return u?.protocol === "https:" && (u.hostname === "apple.com" || u.hostname.endsWith(".apple.com"));
};

// Solo páginas web: la web de Apple no debe poder abrir archivos ni otros programas.
const puedeAbrirFuera = (url) => ["http:", "https:"].includes(leer(url)?.protocol);

// -3 es una navegación cancelada, que no es un fallo.
const esFalloDeRed = (codigo, esMarcoPrincipal) => esMarcoPrincipal && codigo !== -3;

// DRM, pantalla completa y «copiar enlace». Electron concede todo lo demás si no se le dice lo
// contrario.
const PERMISOS = ["mediaKeySystem", "fullscreen", "clipboard-sanitized-write"];
const permisoConcedido = (permiso, url) => PERMISOS.includes(permiso) && esDeApple(url);

// Copia la página de la canción que suena. El enlace viene de la web: solo vale si es de Apple.
const copiarEnlace = (estado, portapapeles) => {
  const url = estado.pista?.url;
  if (!esDeApple(url)) return false;
  portapapeles.writeText(leer(url).href); // sin espacios ni saltos que traiga el original
  return true;
};

module.exports = { copiarEnlace, esDeApple, puedeAbrirFuera, esFalloDeRed, permisoConcedido };
