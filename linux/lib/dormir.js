// Temporizador para que la música se apague sola. Vive en el proceso principal: sigue contando
// aunque se cierre el minirreproductor.

const MODOS = [15, 30, 60, "cancion", null];

const crearTemporizador = (pausar, avisar, reloj = { ahora: Date.now, poner: setTimeout, quitar: clearTimeout }) => {
  let modo = null;
  let hasta = null;
  let pendiente;
  let ultimo = { clave: null, posicion: 0, duracion: 0 }; // lo que suena
  let origen; // la canción que hay que dejar terminar
  let cortada = false; // ya terminó; falta que suene algo para pausarlo
  let espera;

  const actual = () => ({ modo, hasta });
  const poner = (nuevo) => {
    if (!MODOS.includes(nuevo)) return;
    reloj.quitar(pendiente);
    reloj.quitar(espera);
    cortada = false;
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
    estado({ pista, posicion, estado }) {
      // `setTimeout` no cuenta el tiempo con el equipo suspendido.
      if (hasta !== null && reloj.ahora() >= hasta) return cumplir();
      const antes = ultimo;
      ultimo = {
        clave: pista ? JSON.stringify([pista.titulo, pista.artista, pista.duracion]) : null,
        posicion,
        duracion: pista?.duracion ?? 0,
      };
      if (modo !== "cancion") return;
      // Con «repetir una» la canción no cambia: vuelve a empezar desde el final.
      const repetida = antes.duracion > 0 && antes.posicion >= antes.duracion - 3 && posicion < 3;
      // El reproductor puede quedarse sin canción entre una y otra, y entonces pausar no hace nada:
      // se espera a que vuelva a sonar. Si no vuelve, se acabó la cola.
      if (!pista) {
        if (origen === null || cortada) return;
        cortada = true;
        espera = reloj.poner(() => poner(null), 15000);
        return;
      }
      origen ??= ultimo.clave;
      if (ultimo.clave !== origen || repetida) cortada = true;
      if (cortada && estado === "sonando") cumplir();
    },
  };
};

module.exports = { crearTemporizador };
