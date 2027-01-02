// Lo que puede y no puede hacer cualquier ventana con la web: la principal y las emergentes del
// inicio de sesión.

const { esDeApple } = require("./navegacion");

const vigilar = (contenido, abrirFuera) => {
  const navegar = (evento) => {
    if (evento.isMainFrame && !esDeApple(evento.url)) {
      evento.preventDefault();
      abrirFuera(evento.url);
    }
  };
  contenido.on("will-navigate", navegar);
  contenido.on("will-redirect", navegar);
  contenido.setWindowOpenHandler(({ url }) => {
    if (esDeApple(url) || url === "about:blank") return { action: "allow" };
    abrirFuera(url);
    return { action: "deny" };
  });
  // Un marco ajeno incrustado en la web de Apple podría abrir una ventana en blanco y escribir en ella
  // un inicio de sesión falso, que sin barra de direcciones no se distinguiría del real.
  contenido.on("did-create-window", (hija) => {
    const quien = hija.webContents.opener;
    if (quien && !esDeApple(quien.origin)) hija.destroy();
  });
  // La web de Apple pide confirmar antes de salir y Electron, en vez de preguntar, no cierra.
  contenido.on("will-prevent-unload", (evento) => evento.preventDefault());
};

// Deja pasar una llamada por intervalo: una página no debe llenar el navegador de pestañas.
const crearFreno = (hacer, cada = 1000, ahora = Date.now) => {
  let ultima = -Infinity;
  return (...argumentos) => {
    if (ahora() - ultima < cada) return;
    ultima = ahora();
    hacer(...argumentos);
  };
};

module.exports = { vigilar, crearFreno };
