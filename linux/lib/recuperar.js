// Anya pasa días abierta. Si el proceso de la web muere, cerrar y abrir la ventana solo enseña
// la misma página muerta, así que se carga de nuevo, como mucho tres veces por minuto.

const crearRecuperador = (recargar, ahora = Date.now) => {
  let recientes = [];
  return (motivo) => {
    if (motivo === "clean-exit") return;
    recientes = recientes.filter((t) => ahora() - t < 60_000);
    if (recientes.length >= 3) return;
    recientes.push(ahora());
    recargar();
  };
};

module.exports = { crearRecuperador };
