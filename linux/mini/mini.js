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

// La portada se inclina hacia el ratón.
$("marco").onpointermove = (e) => {
  const caja = $("marco").getBoundingClientRect();
  const x = (e.clientX - caja.left) / caja.width;
  const y = (e.clientY - caja.top) / caja.height;
  const estilo = $("marco").style;
  estilo.setProperty("--giro-y", `${(x - 0.5) * 12}deg`);
  estilo.setProperty("--giro-x", `${(0.5 - y) * 12}deg`);
  estilo.setProperty("--luz-x", `${x * 100}%`);
  estilo.setProperty("--luz-y", `${y * 100}%`);
};
$("marco").onpointerleave = () => {
  for (const nombre of ["--giro-x", "--giro-y"]) $("marco").style.removeProperty(nombre);
};

// Letra. `desde` es cuándo llegó el último segundo, para contar el tiempo entre avisos.
let sincronizada = null; // las líneas, si tienen segundo
let desde = performance.now();
let actual = -1;
let reloj;
let manoHasta = 0; // mientras se desplaza a mano, la letra no se mueve sola

const AVISOS = {
  cargando: "Buscando la letra…", "no-hay": "No hay letra para esta canción",
  instrumental: "♪ Instrumental ♪", error: "No se pudo consultar la letra", nada: "Nada sonando",
};

const elemento = (tipo, texto, clase = "") => {
  const e = document.createElement(tipo);
  e.textContent = texto; // el texto viene de fuera: nunca como HTML
  e.className = clase;
  return e;
};

// La línea que suena se parte en letras para que ondeen; las demás quedan como texto normal.
const vestir = (verso, cantando) => {
  if (verso.tagName !== "BUTTON" || verso.classList.contains("ondea") === cantando) return;
  verso.classList.toggle("ondea", cantando);
  const texto = verso.getAttribute("aria-label");
  if (!cantando) {
    verso.textContent = texto;
    return;
  }
  let i = 0;
  verso.replaceChildren(...window.trocear(texto).map((palabra) => {
    if (typeof palabra === "string") return palabra;
    const grupo = elemento("span", "", palabra.length > 14 ? "palabra larguisima" : "palabra");
    grupo.append(...palabra.map((letra) => {
      const span = elemento("span", letra, "letra");
      span.style.setProperty("--i", i++);
      return span;
    }));
    return grupo;
  }));
};

const centrar = (deGolpe) => {
  const verso = $("versos").children[Math.max(0, actual)];
  if (!verso || performance.now() < manoHasta) return;
  const caja = $("letra");
  caja.scrollTo({ top: verso.offsetTop - caja.clientHeight / 2 + verso.offsetHeight / 2, behavior: deGolpe ? "instant" : "smooth" });
};

const marcar = (deGolpe = false) => {
  if (!sincronizada) return;
  const segundos = window.tiempoEstimado(posicion, desde, performance.now(), sonando);
  const linea = window.lineaActual(sincronizada, segundos + 0.15);
  if (linea === actual && !deGolpe) return;
  actual = linea;
  [...$("versos").children].forEach((verso, i) => {
    verso.classList.toggle("ahora", i === linea);
    verso.classList.toggle("pasada", i < linea);
    vestir(verso, i === linea);
  });
  centrar(deGolpe);
};

const latir = () => {
  clearInterval(reloj);
  if (sincronizada && sonando && document.body.classList.contains("con-letra")) reloj = setInterval(marcar, 200);
};

window.anya.alLetra(({ tipo, lineas }) => {
  sincronizada = tipo === "sincronizada" ? lineas : null;
  actual = -1;
  manoHasta = 0;
  const versos = tipo === "sincronizada"
    ? lineas.map(({ t, linea }) => {
      const boton = elemento("button", linea || "♪");
      boton.setAttribute("aria-label", linea || "♪"); // se lee entera aunque vaya por letras
      boton.onclick = () => { manoHasta = 0; window.anya.ordenar("ir_a", { segundos: t }); };
      return boton;
    })
    : tipo === "plana"
      ? [elemento("p", "Sin sincronizar", "credito"), ...lineas.map(({ linea }) => elemento("p", linea || " "))]
      : [elemento("p", AVISOS[tipo] ?? "", "aviso")];
  if (lineas) versos.push(elemento("p", "Letra: LRCLIB", "credito"));
  $("versos").classList.toggle("quieta", !sincronizada);
  $("versos").replaceChildren(...versos);
  $("letra").scrollTop = 0;
  marcar(true);
  latir();
});

// La letra y la cola ocupan el mismo sitio: solo una a la vez. `null` vuelve a la portada.
const verPanel = (panel) => {
  const letraAbierta = document.body.classList.contains("con-letra");
  document.body.classList.toggle("con-panel", !!panel);
  document.body.classList.toggle("con-letra", panel === "letra");
  document.body.classList.toggle("con-cola", panel === "cola");
  $("ver-letra").setAttribute("aria-pressed", panel === "letra");
  $("ver-cola").setAttribute("aria-pressed", panel === "cola");
  if (letraAbierta !== (panel === "letra")) window.anya.verLetra(panel === "letra");
  latir();
};
const alternarPanel = (panel) => verPanel(document.body.classList.contains(`con-${panel}`) ? null : panel);
$("ver-letra").onclick = () => alternarPanel("letra");
$("ver-cola").onclick = () => alternarPanel("cola");

let colaPintada;
const pintarCola = (cola, repetir) => {
  const clave = JSON.stringify([cola, repetir]);
  if (clave === colaPintada) return;
  colaPintada = clave;
  $("siguientes").replaceChildren(...(cola.length ? cola.map(({ indice, titulo, artista }) => {
    const boton = document.createElement("button");
    boton.append(elemento("span", titulo), elemento("span", artista));
    // El segundo clic de un doble clic caería sobre la lista ya cambiada.
    boton.onclick = (e) => e.detail < 2 && window.anya.ordenar("ir_a_cola", { indice });
    const fila = document.createElement("li");
    fila.append(boton);
    return fila;
  }) : [elemento("p", repetir === "todo" ? "Después vuelve a empezar" : "No hay más canciones en la cola")]));
};
// Un clic no deja el foco en el botón: si no, `Espacio` lo volvería a pulsar en vez de pausar. Con
// `Tab` se sigue llegando a todos.
document.addEventListener("mousedown", (e) => e.target.closest("button") && e.preventDefault());
$("letra").onwheel = () => { manoHasta = performance.now() + 4000; };

// Volumen: rueda del ratón o flechas arriba y abajo. `pedido` recuerda lo último que se pidió, porque
// la rueda va más deprisa que la respuesta del reproductor.
let volumen = null;
let pedido = null;
let olvidar;
let ocultar;
const moverVolumen = (pasos) => {
  if (volumen === null) return;
  pedido = window.subirVolumen(pedido ?? volumen, pasos);
  window.anya.ordenar("volumen", { nivel: pedido });
  pintarVolumen(pedido);
  clearTimeout(olvidar);
  olvidar = setTimeout(() => { pedido = null; }, 800);
  $("aviso-volumen").classList.add("visible");
  clearTimeout(ocultar);
  ocultar = setTimeout(() => $("aviso-volumen").classList.remove("visible"), 1200);
};
const pintarVolumen = (nivel) => {
  $("nivel").value = nivel;
  $("nivel").style.setProperty("--lleno", `${nivel * 100}%`);
  $("aviso-volumen").style.setProperty("--nivel", nivel);
  $("aviso-volumen").querySelector("b").textContent = `${Math.round(nivel * 100)} %`;
};
const rueda = window.crearRueda();
document.addEventListener("wheel", (e) => {
  if (!e.deltaY || e.target.closest("#letra, #cola")) return;
  const paso = rueda(e.deltaY);
  if (paso) moverVolumen(paso);
});
// Tras usar una barra con el ratón, las flechas vuelven a ser las de siempre. Con `Tab` no cambia.
for (const id of ["barra", "nivel"]) {
  $(id).addEventListener("pointerup", () => setTimeout(() => $(id).blur()));
}

$("nivel").oninput = () => {
  pedido = $("nivel").valueAsNumber;
  window.anya.ordenar("volumen", { nivel: pedido });
  pintarVolumen(pedido);
  clearTimeout(olvidar);
  olvidar = setTimeout(() => { pedido = null; }, 800);
};

// Extras.
const alternarExtras = () => {
  const abiertos = document.body.classList.toggle("con-extras");
  $("mas").setAttribute("aria-expanded", abiertos);
  $("extras").inert = !abiertos;
  if (!abiertos && !$("dormir-opciones").hidden) alternarDormir();
};
$("mas").onclick = alternarExtras;
$("aleatorio").onclick = () => window.anya.ordenar("aleatorio", { activo: $("aleatorio").getAttribute("aria-pressed") !== "true" });

$("repetir").onclick = () => window.anya.ordenar("repetir", { modo: window.siguienteRepeticion($("repetir").dataset.modo) });

$("compartir").onclick = () => window.anya.compartir();
let quitarNota;
window.anya.alCopiar(() => {
  $("nota").classList.add("visible");
  clearTimeout(quitarNota);
  quitarNota = setTimeout(() => $("nota").classList.remove("visible"), 1600);
});

// Temporizador para apagar la música.
let dormir = { modo: null, hasta: null };
const pintarDormir = () => {
  $("temporizador").setAttribute("aria-pressed", dormir.modo !== null);
  const minutos = dormir.hasta ? Math.max(1, Math.ceil((dormir.hasta - Date.now()) / 60000)) : null;
  $("quedan").textContent = minutos ?? "";
  $("temporizador").title = minutos ? `Se apaga en ${minutos} min` : dormir.modo ? "Se apaga al terminar esta canción" : "Temporizador (T)";
  for (const opcion of $("dormir-opciones").children) {
    opcion.setAttribute("aria-pressed", String(dormir.modo ?? "") === opcion.dataset.modo);
  }
};
const alternarDormir = () => {
  $("dormir-opciones").hidden = !$("dormir-opciones").hidden;
  $("temporizador").setAttribute("aria-expanded", !$("dormir-opciones").hidden);
};
$("temporizador").onclick = alternarDormir;
for (const opcion of $("dormir-opciones").children) {
  const { modo } = opcion.dataset;
  opcion.onclick = () => {
    window.anya.dormir(modo === "" ? null : Number(modo) || modo);
    alternarDormir();
  };
}
window.anya.alDormir((datos) => { dormir = datos; pintarDormir(); });
setInterval(pintarDormir, 15000);

// Modo compacto. El tamaño de la ventana lo cambia el proceso principal y avisa de vuelta.
const compactar = () => window.anya.compactar(!document.body.classList.contains("compacto"));
$("compacto").onclick = compactar;
window.anya.alCompacto((si) => {
  if (si) {
    verPanel(null);
    if (document.body.classList.contains("con-extras")) alternarExtras();
  }
  document.body.classList.toggle("compacto", si);
  $("compacto").setAttribute("aria-pressed", si);
  $("compacto").title = si ? "Modo grande (K)" : "Modo compacto (K)";
  cancion = undefined; // los textos se vuelven a medir con el ancho nuevo
});

window.anya.alEstado((estado) => {
  const v = window.vista(estado);
  document.body.classList.toggle("vacio", !v.activa);
  if (v.sonando !== sonando) desde = performance.now();
  sonando = v.sonando;
  document.body.classList.toggle("sonando", v.sonando);
  document.body.classList.toggle("cargando", v.cargando);

  const clave = JSON.stringify([v.titulo, v.artista, v.album, v.duracion]);
  const otra = clave !== cancion;
  if (otra) {
    cancion = clave;
    escribir("titulo", v.titulo);
    escribir("artista", v.activa ? v.artista : "Elige una canción en Anya");
    escribir("album", v.album);
    $("textos").classList.remove("cambia");
    void $("textos").offsetWidth; // reinicia la animación
    $("textos").classList.add("cambia");
  }
  ponerPortada(v.portada);
  pintarCola(v.cola, v.repetir);
  $("compartir").disabled = !v.compartible;
  volumen = v.volumen;
  if (volumen !== null && pedido === null) pintarVolumen(volumen);
  $("aleatorio").setAttribute("aria-pressed", v.aleatorio);
  $("repetir").dataset.modo = v.repetir;
  $("repetir").setAttribute("aria-pressed", v.repetir !== "no");
  $("repetir").title = { no: "Repetir", todo: "Repitiendo todo", una: "Repitiendo una" }[v.repetir];
  $("nivel").disabled = volumen === null;
  // Las emisoras en directo no hacen caso a estos dos.
  for (const id of ["aleatorio", "repetir"]) $(id).disabled = volumen === null || v.enVivo;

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
    if (v.posicion !== posicion) desde = performance.now();
    avanzar(v.posicion, v.duracion, otra);
  }
  marcar();
  latir();
});

$("cerrar").onclick = () => window.close();
// La portada nueva entra por el lado hacia el que se avanza.
for (const id of ["anterior", "siguiente"]) {
  $(id).onclick = () => {
    document.body.dataset.direccion = id;
    window.anya.ordenar(id);
  };
}
document.addEventListener("keydown", (e) => {
  const compacto = document.body.classList.contains("compacto");
  if (e.code === "KeyK" && !e.ctrlKey) {
    if (!e.repeat) compactar();
  } else if (compacto && ["KeyL", "KeyC", "KeyM", "KeyT"].includes(e.code)) {
    // En compacto no hay sitio para paneles.
  } else if (e.code === "KeyL" && !e.ctrlKey) {
    if (!e.repeat) alternarPanel("letra");
  } else if (e.code === "KeyC" && !e.ctrlKey) {
    if (!e.repeat) alternarPanel("cola");
  } else if (e.code === "KeyT" && !e.ctrlKey) {
    if (!e.repeat) {
      if (!document.body.classList.contains("con-extras")) alternarExtras();
      alternarDormir();
    }
  } else if (e.code === "KeyM" && !e.ctrlKey) {
    if (!e.repeat) alternarExtras();
  } else if ((e.key === "ArrowUp" || e.key === "ArrowDown") && e.target.type !== "range") {
    e.preventDefault();
    moverVolumen(e.key === "ArrowUp" ? 1 : -1);
  } else if (e.code === "Space" && !(e.target instanceof HTMLButtonElement)) {
    e.preventDefault();
    $("alternar").click();
  } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && e.target.type !== "range" && !$("barra").disabled) {
    const segundos = $("barra").valueAsNumber + (e.key === "ArrowRight" ? 5 : -5);
    window.anya.ordenar("ir_a", { segundos: Math.max(0, Math.min(segundos, Number($("barra").max))) });
  }
});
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
