// Da a `puente.js` y `precarga.js` lo que en Windows les da Tauri, y los ejecuta en el mundo de
// la página. Los dos comprueban por su cuenta que están en Apple Music.
const { contextBridge, ipcRenderer, webFrame } = require("electron");

if (location.origin === "https://music.apple.com") {
  contextBridge.exposeInMainWorld("__TAURI_INTERNALS__", {
    invoke: async (orden, { evento } = {}) => {
      if (orden !== "evento" || !(await ipcRenderer.invoke("evento", evento))) {
        throw new Error("mensaje rechazado");
      }
    },
  });
  for (const guion of ipcRenderer.sendSync("guiones")) webFrame.executeJavaScript(guion);
}
