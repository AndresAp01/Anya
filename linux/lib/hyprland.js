// Avisos de Hyprland por su segundo zócalo. Recargar la configuración (lo hace cada cambio de tema
// de Omarchy) borra las reglas de ventana enviadas en caliente.

const net = require("node:net");
const path = require("node:path");

const zocalo = () => (process.env.HYPRLAND_INSTANCE_SIGNATURE && process.env.XDG_RUNTIME_DIR
  ? path.join(process.env.XDG_RUNTIME_DIR, "hypr", process.env.HYPRLAND_INSTANCE_SIGNATURE, ".socket2.sock")
  : null);

// Devuelve la función que deja de escuchar.
const alRecargar = (avisar, ruta = zocalo()) => {
  if (!ruta) return () => {};
  const conexion = net.createConnection(ruta);
  let resto = "";
  conexion.setEncoding("utf8");
  conexion.on("data", (texto) => {
    const lineas = (resto + texto).split("\n");
    resto = lineas.pop();
    for (const linea of lineas) if (linea.startsWith("configreloaded>>")) avisar();
  });
  conexion.on("error", () => {});
  return () => conexion.destroy();
};

module.exports = { alRecargar };
