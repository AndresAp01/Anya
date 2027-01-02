const { test } = require("node:test");
const assert = require("node:assert/strict");
const { vista, reloj, crearArrastre, tiempoEstimado, lineaActual, subirVolumen, siguienteRepeticion, crearRueda, trocear } = require("./vista");

const PISTA = { titulo: "Uno", artista: "Artista", album: "A", portada: "https://is1-ssl.mzstatic.com/x/{w}x{h}bb.{f}", duracion: 200 };
const ESTADO = { sesion_iniciada: true, pista: PISTA, estado: "sonando", posicion: 72, volumen: 1, error: null };

test("dibuja la canción que suena", () => {
  assert.deepEqual(vista(ESTADO), {
    titulo: "Uno", artista: "Artista", album: "A", portada: "https://is1-ssl.mzstatic.com/x/640x640bb.jpg",
    sonando: true, cargando: false, enVivo: false, posicion: 72, duracion: 200, activa: true, volumen: 1, aleatorio: false, repetir: "no", cola: [], compartible: false,
  });
});

test("en pausa muestra reproducir; cargando cuenta como sonando", () => {
  assert.equal(vista({ ...ESTADO, estado: "pausado" }).sonando, false);
  assert.equal(vista({ ...ESTADO, estado: "cargando" }).sonando, true);
});

test("distingue cargando y una emisión sin duración", () => {
  assert.equal(vista({ ...ESTADO, estado: "cargando" }).cargando, true);
  const radio = vista({ ...ESTADO, pista: { ...PISTA, duracion: 0 } });
  assert.equal(radio.enVivo, true);
  assert.equal(radio.activa, true);
  assert.equal(vista({ ...ESTADO, pista: null }).enVivo, false);
});

test("sin canción o sin sesión lo dice y desactiva los botones", () => {
  const nada = vista({ ...ESTADO, pista: null });
  assert.equal(nada.titulo, "Nada sonando");
  assert.equal(nada.activa, false);
  assert.equal(vista({ ...ESTADO, sesion_iniciada: false, pista: null }).titulo, "Inicia sesión en Anya");
});

test("solo carga portadas de Apple", () => {
  for (const portada of [null, "http://is1-ssl.mzstatic.com/a.jpg", "https://mzstatic.com.ejemplo.net/a.jpg", "file:///etc/passwd"]) {
    assert.equal(vista({ ...ESTADO, pista: { ...PISTA, portada } }).portada, null, String(portada));
  }
});

test("escribe el tiempo como un reloj", () => {
  assert.equal(reloj(0), "0:00");
  assert.equal(reloj(72.9), "1:12");
  assert.equal(reloj(3725), "1:02:05");
});

function montarArrastre() {
  const saltos = [];
  return { saltos, arrastre: crearArrastre((s) => saltos.push(s)) };
}

test("soltar la barra donde estaba no la deja congelada", () => {
  const { saltos, arrastre } = montarArrastre();
  arrastre.mover("Uno");
  assert.equal(arrastre.activo, true);
  arrastre.soltar(); // sin evento de cambio
  assert.equal(arrastre.activo, false);
  assert.deepEqual(saltos, []);
});

test("salta aunque el cambio llegue después de soltar", () => {
  const { saltos, arrastre } = montarArrastre();
  arrastre.mover("Uno");
  arrastre.soltar();
  arrastre.cambiar(60, "Uno");
  assert.deepEqual(saltos, [60]);
});

test("si cambia la canción a medio arrastre, no salta en la nueva", () => {
  const { saltos, arrastre } = montarArrastre();
  arrastre.mover("Uno");
  arrastre.mover("Dos");
  arrastre.cambiar(100, "Dos");
  assert.deepEqual(saltos, []);
  assert.equal(arrastre.activo, false);
  arrastre.mover("Dos"); // el siguiente arrastre ya vale
  arrastre.cambiar(30, "Dos");
  assert.deepEqual(saltos, [30]);
});

test("estima el segundo entre un aviso y el siguiente", () => {
  assert.equal(tiempoEstimado(10, 1000, 1500, true), 10.5);
  assert.equal(tiempoEstimado(10, 1000, 9000, true), 11); // sin avisos no se adelanta más
  assert.equal(tiempoEstimado(10, 1000, 9000, false), 10);
});

test("halla la línea que suena", () => {
  const lineas = [{ t: 5 }, { t: 10 }, { t: 20 }];
  assert.equal(lineaActual(lineas, 0), -1);
  assert.equal(lineaActual(lineas, 10), 1);
  assert.equal(lineaActual(lineas, 99), 2);
});

// Electron aplica las zonas de arrastre en el orden del documento: lo que vaya después de un botón
// y lo cubra le quita los clics.
test("los botones de las esquinas van después de main para que reciban el ratón", () => {
  const html = require("node:fs").readFileSync(require("node:path").join(__dirname, "index.html"), "utf8");
  for (const id of ["cerrar", "compacto", "ver-letra"]) {
    assert.ok(html.indexOf(`id="${id}"`) > html.indexOf("</main>"), id);
  }
});

test("sube y baja el volumen de cinco en cinco sin salirse", () => {
  assert.equal(subirVolumen(0.5, 1), 0.55);
  assert.equal(subirVolumen(0.52, -1), 0.45);
  assert.equal(subirVolumen(1, 1), 1);
  assert.equal(subirVolumen(0.03, -1), 0);
});

test("pasa el volumen, o nada si aún no se sabe", () => {
  assert.equal(vista({ estado: "pausado", volumen: 0.3 }).volumen, 0.3);
  assert.equal(vista({ estado: "pausado", volumen: null }).volumen, null);
});

test("el botón de repetir va de nada a todo, a una y vuelta", () => {
  assert.deepEqual(["no", "todo", "una"].map(siguienteRepeticion), ["todo", "una", "no"]);
});

test("solo se puede compartir una canción con enlace", () => {
  assert.equal(vista({ ...ESTADO, pista: { ...PISTA, url: "https://music.apple.com/x" } }).compartible, true);
});

test("la rueda da un paso por muesca, y en panel táctil hace falta recorrer algo", () => {
  const rueda = crearRueda();
  assert.deepEqual([-120, -120, 120].map(rueda), [1, 1, -1]);
  const tactil = crearRueda();
  assert.equal(Array.from({ length: 12 }, () => tactil(-4)).reduce((a, b) => a + b), 0);
  assert.equal(tactil(-4), 1);
  assert.equal(tactil(30), 0); // al cambiar de sentido empieza de cero
  assert.equal(tactil(30), -1);
});

test("trocea una línea en palabras y letras para el oleaje", () => {
  assert.deepEqual(trocear("La mar"), [["L", "a"], " ", ["m", "a", "r"]]);
  assert.deepEqual(trocear("sí 👩‍🎤"), [["s", "í"], " ", ["👩‍🎤"]]);
});

test("no parte las letras que van unidas", () => {
  assert.deepEqual(trocear("مرحبا بك"), [["مرحبا"], " ", ["بك"]]);
});
