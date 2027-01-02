// Dibuja en la ventana lo que decide `vista.js` y pide órdenes al pulsar.
const $ = (id) => document.getElementById(id);
const PLAY = "M8 5v14l11-7z";
const PAUSA = "M7 5h4v14H7zM13 5h4v14h-4z";

let sonando = false;
let cancion = "";
const arrastre = window.crearArrastre((segundos) => window.anya.ordenar("ir_a", { segundos }));

window.anya.alColores((colores) => {
  for (const [nombre, color] of Object.entries(colores)) {
    document.documentElement.style.setProperty(`--${nombre}`, color);
  }
});

window.anya.alEstado((estado) => {
  const v = window.vista(estado);
  sonando = v.sonando;
  cancion = JSON.stringify([v.titulo, v.artista, v.duracion]);
  $("titulo").textContent = $("titulo").title = v.titulo;
  $("artista").textContent = v.artista;
  if (v.portada && $("portada").src !== v.portada) $("portada").src = v.portada;
  $("portada").hidden = !v.portada;
  $("sin-portada").hidden = !!v.portada;
  $("icono").setAttribute("d", v.sonando ? PAUSA : PLAY);
  $("alternar").title = v.sonando ? "Pausar" : "Reproducir";
  $("alternar").setAttribute("aria-label", $("alternar").title);
  for (const id of ["anterior", "alternar", "siguiente", "barra"]) $(id).disabled = !v.activa;
  $("duracion").textContent = window.reloj(v.duracion);
  $("barra").max = v.duracion;
  // Mientras se arrastra, los segundos que llegan no mueven la barra.
  if (!arrastre.activo) {
    $("barra").value = v.posicion;
    $("posicion").textContent = window.reloj(v.posicion);
  }
});

$("anterior").onclick = () => window.anya.ordenar("anterior");
$("siguiente").onclick = () => window.anya.ordenar("siguiente");
$("alternar").onclick = () => window.anya.ordenar(sonando ? "pausar" : "reproducir");
$("barra").oninput = () => {
  arrastre.mover(cancion);
  $("posicion").textContent = window.reloj($("barra").valueAsNumber);
};
$("barra").onchange = () => arrastre.cambiar($("barra").valueAsNumber, cancion);
for (const evento of ["pointerup", "pointercancel", "blur"]) {
  $("barra").addEventListener(evento, () => arrastre.soltar());
}

window.anya.listo();
