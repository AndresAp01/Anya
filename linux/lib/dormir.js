// Temporizador para que la música se apague sola. Vive en el proceso principal: sigue contando
// aunque se cierre el minirreproductor.

const MODOS = [15, 30, 60, "cancion", null];

const crearTemporizador = (pausar, avisar, reloj = { ahora: Date.now, poner: setTimeout, quitar: clearTimeout }) => {
  let modo = null;
  let hasta = null;
  let pendiente;
  let ultimo = { clave: null, posicion: 0, duracion: 0 }; // lo que suena
  let origen; // la canción que hay que dejar terminar

  const actual = () => ({ modo, hasta });
  const poner = (nuevo) => {
    if (!MODOS.includes(nuevo)) return;
    reloj.quitar(pendiente);
    modo = nuevo;
    hasta = null;
    origen = ultimo.clave;
    if (typeof modo === "number") {
      hasta = reloj.ahora() + modo * 60000;
      pendiente = reloj.poner(cumplir, modo * 60000);
    }
    avisar(actual());
  };
  const cumplir = () => {
    pausar();
    poner(null);
  };

  return {
    actual,
    poner,
    estado({ pista, posicion }) {
      const antes = ultimo;
      ultimo = {
        clave: pista ? JSON.stringify([pista.titulo, pista.artista, pista.duracion]) : null,
        posicion,
        duracion: pista?.duracion ?? 0,
      };
      if (modo !== "cancion") return;
      // Con «repetir una» la canción no cambia: vuelve a empezar desde el final.
      const repetida = antes.duracion > 0 && antes.posicion >= antes.duracion - 3 && posicion < 3;
      if (ultimo.clave !== origen || repetida) cumplir();
    },
  };
};

module.exports = { crearTemporizador };
