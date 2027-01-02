// Iconos entre los que se puede elegir desde el icono de la barra. Las fuentes en SVG están en
// `docs/assets/icono/`.

const fs = require("node:fs");
const path = require("node:path");

const CARPETA = path.join(__dirname, "..", "iconos");
const ICONOS = [
  { id: "brasa", nombre: "Brasa" },
  { id: "arena", nombre: "Arena y terracota" },
  { id: "vino", nombre: "Marfil y vino" },
  { id: "orbita", nombre: "Órbita (años 2000)" },
  { id: "laminas", nombre: "Láminas" },
  { id: "pulso", nombre: "Pulso" },
  { id: "arco", nombre: "Arco perla" },
  { id: "clasico", nombre: "Clásico" },
];

const existe = (id) => ICONOS.some((i) => i.id === id);

const leerElegido = (carpeta) => {
  try {
    const id = fs.readFileSync(path.join(carpeta, "icono.txt"), "utf8").trim();
    return existe(id) ? id : ICONOS[0].id;
  } catch {
    return ICONOS[0].id;
  }
};

const guardarElegido = (carpeta, id) => {
  if (!existe(id)) return;
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, "icono.txt"), id);
};

const rutas = (id) => ({
  grande: path.join(CARPETA, `${id}.png`),
  bandeja: path.join(CARPETA, `${id}-bandeja.png`),
});

// El lanzador y el dock toman el icono de `anya.desktop`. Solo se toca el de esta copia.
const ponerEnLanzador = (lanzador, app, icono) => {
  let texto;
  try {
    texto = fs.readFileSync(lanzador, "utf8");
  } catch {
    return; // sin instalar
  }
  if (!texto.includes(`"${app}"`)) return;
  const nuevo = texto.replace(/^Icon=.*$/m, () => `Icon=${icono}`);
  if (nuevo !== texto) fs.writeFileSync(lanzador, nuevo);
};

module.exports = { ICONOS, leerElegido, guardarElegido, rutas, ponerEnLanzador };
