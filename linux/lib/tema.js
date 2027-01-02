// Los colores del tema de Omarchy para las ventanas propias de Anya.

const POR_DEFECTO = Object.freeze({ fondo: "#1f1f23", texto: "#eeeeee", acento: "#fa586a" });
const CLAVES = { fondo: "background", texto: "foreground", acento: "accent" };

const leerColores = (toml) => Object.fromEntries(Object.entries(CLAVES).map(([nombre, clave]) => {
  const color = toml.match(new RegExp(`^${clave}\\s*=\\s*"(#[0-9a-fA-F]{3,8})"`, "m"))?.[1];
  return [nombre, color ?? POR_DEFECTO[nombre]];
}));

module.exports = { leerColores, POR_DEFECTO };
