// La ventana de temas. Rust revisa los colores, guarda los archivos y pinta la web; aquí solo
// se dibuja lo que responde. Los nombres de los temas son texto de otros: siempre textContent.
const pedir = (orden, datos) => window.__TAURI_INTERNALS__.invoke(orden, datos);
const $ = (id) => document.getElementById(id);
const COLORES = ["fondo", "panel", "elevado", "texto", "secundario", "tenue", "acento", "sobre_acento"];
const EDITABLES = ["fondo", "texto", "acento"];

let vista;
let borrador = false;

const vestir = (elemento, tema) => {
  for (const c of COLORES) elemento.style.setProperty(`--${c}`, tema[c]);
};
const elegido = () => vista.temas.find((t) => t.id === vista.elegido);
const decir = (texto) => { $("mensaje").textContent = texto; };
const intentar = async (accion) => {
  try { await accion(); } catch (error) { decir(String(error)); }
};

function tarjeta(tema) {
  const boton = document.createElement("button");
  boton.className = "tarjeta";
  vestir(boton, tema);
  boton.style.setProperty("--borde", tema.tenue);
  boton.style.setProperty("--marca", elegido().acento);
  boton.setAttribute("aria-pressed", tema.id === vista.elegido);
  const nombre = document.createElement("span");
  nombre.textContent = nombre.title = tema.nombre;
  const muestra = document.createElement("span");
  muestra.className = "muestra";
  muestra.append(...Array.from({ length: 4 }, () => document.createElement("i")));
  boton.append(nombre, muestra);
  boton.dataset.id = tema.id;
  boton.onclick = () => intentar(async () => {
    dibujar(await pedir("elegir_tema", { id: tema.id }));
    decir("");
  });
  return boton;
}

function dibujar(nueva) {
  vista = nueva;
  const conFoco = document.activeElement?.dataset?.id;
  $("incompatible").hidden = !vista.incompatible;
  $("tarjetas").replaceChildren(...vista.temas.map(tarjeta));
  if (conFoco) [...$("tarjetas").children].find((b) => b.dataset.id === conFoco)?.focus();
  $("descartados").replaceChildren(...vista.descartados.map(({ archivo, motivo }) => {
    const linea = document.createElement("li");
    linea.textContent = `${archivo}.toml no se puede usar: ${motivo}.`;
    return linea;
  }));
  if (!borrador) {
    vestir(document.documentElement, elegido());
    prepararEditor();
  }
}

// Personalizar

function prepararEditor() {
  const tema = elegido();
  $("base").textContent = tema.nombre;
  $("nombre").value = tema.id.startsWith("propio:") ? tema.nombre : "Mi tema";
  $("ajuste").textContent = "";
  for (const c of EDITABLES) mostrarColor(c, tema[c]);
}
function mostrarColor(id, valor) {
  $(id).value = valor;
  $(id).parentElement.querySelector("output").textContent = valor;
}
const colores = () => Object.fromEntries(EDITABLES.map((c) => [c, $(c).value]));

// Al arrastrar en el selector llegan muchos cambios: se envía uno a la vez, el último.
let enviando = false;
let pendiente = false;
async function previsualizar() {
  borrador = true;
  pendiente = true;
  if (enviando) return;
  enviando = true;
  await intentar(async () => {
    while (pendiente && borrador) {
      pendiente = false;
      const pedidos = colores();
      const tema = await pedir("previsualizar_tema", pedidos);
      if (!borrador) break;
      vestir(document.documentElement, tema);
      const cambiados = ["texto", "acento"].filter((c) => tema[c] !== pedidos[c]);
      $("ajuste").textContent = cambiados.length
        ? `Anya ajusta ${cambiados.map((c) => `el ${c} a ${tema[c]}`).join(" y ")} para que se lea.` : "";
    }
  });
  enviando = false;
}
for (const c of EDITABLES) {
  $(c).addEventListener("input", () => { mostrarColor(c, $(c).value); previsualizar(); });
}
$("guardar").onclick = () => intentar(async () => {
  const nueva = await pedir("guardar_tema", { nombre: $("nombre").value, ...colores() });
  borrador = false;
  dibujar(nueva);
  abrir("elegir");
  decir(`Guardado: ${elegido().nombre}.`);
});

// Crear con IA

const escribirInstrucciones = () => intentar(async () => {
  $("instrucciones").value = await pedir("instrucciones_ia", { idea: $("idea").value || $("idea").placeholder });
});
$("idea").addEventListener("input", escribirInstrucciones);
$("copiar").onclick = async () => {
  await escribirInstrucciones();
  try {
    await navigator.clipboard.writeText($("instrucciones").value);
    decir("Copiado. Pégalo en tu IA y trae aquí la respuesta.");
  } catch {
    $("instrucciones").select();
    decir("No se pudo copiar solo. El texto está seleccionado: pulsa Ctrl+C.");
  }
};
$("importar").onclick = () => intentar(async () => {
  dibujar(await pedir("importar_tema", { respuesta: $("respuesta").value }));
  $("respuesta").value = "";
  abrir("elegir");
  decir(`Listo: ${elegido().nombre}.`);
});

// Pestañas

const pestanas = [...document.querySelectorAll("[role=tab]")];
function abrir(id) {
  for (const p of pestanas) {
    const activa = p.getAttribute("aria-controls") === id;
    p.setAttribute("aria-selected", activa);
    p.tabIndex = activa ? 0 : -1;
    $(p.getAttribute("aria-controls")).hidden = !activa;
  }
}
for (const [i, p] of pestanas.entries()) {
  p.onclick = () => intentar(async () => {
    decir("");
    abrir(p.getAttribute("aria-controls"));
    if (borrador && p.id !== "t-editar") {
      // Salir sin guardar vuelve al tema elegido.
      borrador = false;
      dibujar(await pedir("elegir_tema", { id: vista.elegido }));
    }
  });
  p.onkeydown = (e) => {
    const paso = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!paso) return;
    const otra = pestanas[(i + paso + pestanas.length) % pestanas.length];
    otra.focus();
    otra.click();
  };
}

$("carpeta").onclick = () => intentar(() => pedir("abrir_carpeta"));
addEventListener("keydown", (e) => { if (e.key === "Escape") pedir("plugin:window|close"); });

// Rust la llama cuando cambia algún archivo de la carpeta.
window.releer = () => intentar(async () => dibujar(await pedir("ver_temas")));

abrir("elegir");
escribirInstrucciones();
window.releer();
