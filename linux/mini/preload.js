// Lo único que puede hacer la ventana del minirreproductor: recibir estado y colores, y pedir
// órdenes.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("anya", {
  alEstado: (f) => ipcRenderer.on("estado", (_, estado) => f(estado)),
  alColores: (f) => ipcRenderer.on("colores", (_, colores) => f(colores)),
  listo: () => ipcRenderer.send("listo"),
  ordenar: (tipo, datos) => ipcRenderer.send("orden", { tipo, datos }),
});
