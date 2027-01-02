// Lo único que puede hacer la ventana del minirreproductor: recibir estado y colores, y pedir
// órdenes.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("anya", {
  alEstado: (f) => ipcRenderer.on("estado", (_, estado) => f(estado)),
  alColores: (f) => ipcRenderer.on("colores", (_, colores) => f(colores)),
  alLetra: (f) => ipcRenderer.on("letra", (_, letra) => f(letra)),
  alCopiar: (f) => ipcRenderer.on("copiado", () => f()),
  compartir: () => ipcRenderer.send("compartir"),
  alDormir: (f) => ipcRenderer.on("dormir", (_, datos) => f(datos)),
  dormir: (modo) => ipcRenderer.send("dormir", modo),
  alCompacto: (f) => ipcRenderer.on("compacto", (_, si) => f(si)),
  compactar: (si) => ipcRenderer.send("compacto", si),
  listo: () => ipcRenderer.send("listo"),
  verLetra: (abierta) => ipcRenderer.send("ver-letra", abierta),
  ordenar: (tipo, datos) => ipcRenderer.send("orden", { tipo, datos }),
});
