// Dibuja en la ventana lo que decide `vista.js` y pide órdenes al pulsar.
const $ = (id) => document.getElementById(id);
const caratulas = [...document.querySelectorAll(".caratula")];
const resplandores = [...document.querySelectorAll("#fondo div")];

let sonando = false;
let cancion;
let portada; // la que se pidió para la canción actual
let turno = 0; // cuál de las dos carátulas se ve
let posicion = 0;
const arrastre = window.crearArrastre((segundos) => window.anya.ordenar("ir_a", { segundos }));

window.anya.alColores((colores) => {
  for (const [nombre, color] of Object.entries(colores)) {
    document.documentElement.style.setProperty(`--${nombre}`, color);
  }
});

// Las dos carátulas se turnan para fundir una en la otra cuando la nueva ya está descargada.
const sinPortada = () => {
  document.body.classList.add("sin-portada");
  for (const capa of [...caratulas, ...resplandores]) capa.classList.remove("visible");
};
const ponerPortada = (url) => {
  if (url === portada) return;
  portada = url;
  if (!url) return sinPortada();
  const nuevo = 1 - turno;
  const imagen = caratulas[nuevo];
  imagen.onload = () => {
    if (url !== portada) return; // ya suena otra
    turno = nuevo;
    document.body.classList.remove("sin-portada");
    resplandores[nuevo].style.backgroundImage = `url("${url}")`;
    for (const capas of [caratulas, resplandores]) {
      capas[nuevo].classList.add("visible");
      capas[1 - nuevo].classList.remove("visible");
    }
  };
  imagen.onerror = () => url === portada && sinPortada();
  imagen.src = url;
};

// Un texto que no cabe se desliza; la duración depende de cuánto sobre.
const escribir = (id, texto) => {
  const linea = $(id);
  const span = linea.firstElementChild;
  linea.classList.remove("larga");
  span.textContent = linea.title = texto;
  const sobra = span.scrollWidth - linea.clientWidth;
  if (sobra <= 0) return;
  linea.classList.add("larga");
  const total = span.scrollWidth - linea.clientWidth; // con el margen de los lados
  linea.style.setProperty("--sobra", `${-total}px`);
  linea.style.setProperty("--tiempo", `${Math.max(4, total / 28)}s`);
};

// La barra se desliza de un segundo al siguiente; los saltos se ven al momento.
const avanzar = (segundos, duracion, deGolpe) => {
  const pista = $("pista");
  pista.classList.toggle("salto", deGolpe || !sonando || Math.abs(segundos - posicion) > 1.5);
  pista.style.setProperty("--avance", duracion > 0 ? Math.min(1, segundos / duracion) : 0);
  posicion = segundos;
};

window.anya.alEstado((estado) => {
  const v = window.vista(estado);
  sonando = v.sonando;
  document.body.classList.toggle("sonando", v.sonando);
  document.body.classList.toggle("cargando", v.cargando);

  const clave = JSON.stringify([v.titulo, v.artista, v.album, v.duracion]);
  const otra = clave !== cancion;
  if (otra) {
    cancion = clave;
    escribir("titulo", v.titulo);
    escribir("artista", v.artista);
    escribir("album", v.album);
    $("textos").classList.remove("cambia");
    void $("textos").offsetWidth; // reinicia la animación
    $("textos").classList.add("cambia");
  }
  ponerPortada(v.portada);

  $("alternar").title = v.sonando ? "Pausar" : "Reproducir";
  $("alternar").setAttribute("aria-label", $("alternar").title);
  for (const id of ["anterior", "alternar", "siguiente"]) $(id).disabled = !v.activa;
  $("barra").disabled = !v.activa || v.enVivo;
  $("barra").max = v.duracion;
  $("duracion").textContent = v.enVivo ? "En directo" : window.reloj(v.duracion);
  // Mientras se arrastra, los segundos que llegan no mueven la barra.
  if (!arrastre.activo) {
    $("barra").value = v.posicion;
    $("posicion").textContent = window.reloj(v.posicion);
    avanzar(v.posicion, v.duracion, otra);
  }
});

$("cerrar").onclick = () => window.close();
$("anterior").onclick = () => window.anya.ordenar("anterior");
$("siguiente").onclick = () => window.anya.ordenar("siguiente");
$("alternar").onclick = () => window.anya.ordenar(sonando ? "pausar" : "reproducir");
$("barra").oninput = () => {
  arrastre.mover(cancion);
  const segundos = $("barra").valueAsNumber;
  $("posicion").textContent = window.reloj(segundos);
  avanzar(segundos, Number($("barra").max), true);
};
$("barra").onchange = () => arrastre.cambiar($("barra").valueAsNumber, cancion);
for (const evento of ["pointerup", "pointercancel", "blur"]) {
  $("barra").addEventListener(evento, () => arrastre.soltar());
}

window.anya.listo();
