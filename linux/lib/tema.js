// Los colores del tema de Omarchy para las ventanas propias de Anya.

const POR_DEFECTO = Object.freeze({ fondo: "#1f1f23", texto: "#eeeeee", acento: "#fa586a" });
const CLAVES = { fondo: "background", texto: "foreground", acento: "accent" };

// Blanco o negro, lo que se lea mejor encima del color (luminancia de WCAG).
const sobre = (color) => {
  const h = color.slice(1);
  const pares = h.length < 6 ? [...h.slice(0, 3)].map((c) => c + c) : h.match(/../g).slice(0, 3);
  const [r, g, b] = pares.map((p) => {
    const c = parseInt(p, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#000000" : "#ffffff";
};

const leerColores = (toml) => {
  const colores = Object.fromEntries(Object.entries(CLAVES).map(([nombre, clave]) => {
    const color = toml.match(new RegExp(`^${clave}\\s*=\\s*"(#[0-9a-fA-F]{3,8})"`, "m"))?.[1];
    return [nombre, color ?? POR_DEFECTO[nombre]];
  }));
  return { ...colores, "sobre-acento": sobre(colores.acento) };
};

module.exports = { leerColores, POR_DEFECTO };
