// Anya sigue en segundo plano al cerrar la ventana: la música no se corta y la pantalla ya
// construida se conserva. Solo `salir` la cierra de verdad.

const crearCiclo = (ventana, app) => {
  let saliendo = false;
  return {
    mostrar() {
      if (ventana.isMinimized()) ventana.restore();
      ventana.show();
      ventana.focus();
    },
    prepararSalida() {
      saliendo = true;
    },
    salir() {
      saliendo = true;
      app.quit();
    },
    alCerrar(evento) {
      if (saliendo) return;
      evento.preventDefault();
      ventana.hide();
    },
  };
};

module.exports = { crearCiclo };
