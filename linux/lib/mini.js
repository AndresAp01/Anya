// La ventana del minirreproductor: la abre, le cuenta el estado y el tema, y pasa sus órdenes al
// reproductor de Apple después de que `nucleo` las admita.

const { app, BrowserWindow, clipboard } = require("electron");
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const { crearTemporizador } = require("./dormir");
const { leerElegido, rutas } = require("./iconos");
const { alRecargar } = require("./hyprland");
const { crearBuscador, crearSeguidor } = require("./letra");
const { copiarEnlace } = require("./navegacion");
const { leerColores } = require("./tema");

const TITULO = "Anya mini";
const ALTO = 540;
const ALTO_COMPACTO = 112;
const CARPETA = path.join(__dirname, "..", "mini");

const estadoDeOmarchy = () => path.join(
  process.env.XDG_STATE_HOME || path.join(app.getPath("home"), ".local", "state"), "omarchy", "current");

const colores = () => {
  try {
    return leerColores(fs.readFileSync(path.join(estadoDeOmarchy(), "theme", "colors.toml"), "utf8"));
  } catch {
    return leerColores(""); // fuera de Omarchy
  }
};

// Omarchy pone barra de título (`hyprbars`) a toda ventana flotante. Esta regla la quita solo al
// minirreproductor. Se envía cada vez porque recargar la configuración la borra; con el mismo
// nombre no se acumula.
const quitarBarra = () => {
  if (!process.env.HYPRLAND_INSTANCE_SIGNATURE) return;
  execFile("hyprctl", ["eval", `hl.window_rule({ name = "anya-mini-sin-barra", match = { title = "^${TITULO}$" }, ["hyprbars:no_bar"] = true })`],
    () => {}); // sin el complemento de las barras la regla no existe y no hay nada que quitar
};

// En Wayland una aplicación no puede pedir quedarse encima; Hyprland sí sabe fijar una ventana.
// Se elige por título porque la principal comparte proceso.
const fijar = () => {
  if (!process.env.HYPRLAND_INSTANCE_SIGNATURE) return;
  execFile("hyprctl", ["dispatch", `hl.dsp.window.pin({ action = "enable", window = "title:^(${TITULO})$" })`],
    (error) => error && console.error("No se pudo fijar el minirreproductor:", error.message));
};

// Omarchy cambia de tema reescribiendo esta carpeta.
const vigilarTema = (alCambiar) => {
  let espera;
  try {
    const vigia = fs.watch(estadoDeOmarchy(), () => {
      clearTimeout(espera);
      espera = setTimeout(alCambiar, 300);
    });
    return () => { clearTimeout(espera); vigia.close(); };
  } catch {
    return () => {};
  }
};

const crearMini = (reproductor, ordenar) => {
  let ventana;
  let compacto = false; // se recuerda entre aperturas
  const buscarLetra = crearBuscador();
  let letra; // el seguidor de la ventana abierta

  const enviar = (canal, datos) => ventana?.webContents.send(canal, datos);
  const temporizador = crearTemporizador(() => {
    const admitida = reproductor.orden(JSON.stringify({ tipo: "pausar" }));
    if (admitida) ordenar(admitida);
  }, (datos) => enviar("dormir", datos));
  const actualizar = () => {
    const estado = JSON.parse(reproductor.estado());
    temporizador.estado(estado);
    if (!ventana) return;
    enviar("estado", estado);
    letra.pista(estado.pista);
  };

  // La ventana no se puede redimensionar a mano; hay que permitirlo un momento para hacerlo aquí.
  const tamano = () => ({ width: 360, height: compacto ? ALTO_COMPACTO : ALTO });
  const ajustar = () => {
    ventana.setResizable(true);
    ventana.setContentSize(tamano().width, tamano().height);
    ventana.setResizable(false);
  };

  const abrir = () => {
    quitarBarra();
    ventana = new BrowserWindow({
      ...tamano(),
      useContentSize: true,
      frame: false,
      resizable: false,
      maximizable: false,
      fullscreenable: false,
      alwaysOnTop: true,
      show: false,
      title: TITULO,
      backgroundColor: colores().fondo,
      icon: rutas(leerElegido(app.getPath("userData"))).grande,
      webPreferences: { preload: path.join(CARPETA, "preload.js"), sandbox: true, contextIsolation: true },
    });
    const web = ventana.webContents;
    let pendienteDeFijar;
    // El mini solo muestra su propia página.
    web.on("will-navigate", (e) => e.preventDefault());
    web.setWindowOpenHandler(() => ({ action: "deny" }));
    letra = crearSeguidor(buscarLetra, (datos) => enviar("letra", datos));
    ventana.on("page-title-updated", (e) => e.preventDefault());

    web.ipc.on("listo", () => {
      enviar("colores", colores());
      enviar("compacto", compacto);
      enviar("dormir", temporizador.actual());
      actualizar();
    });
    web.ipc.on("ver-letra", (_, abierta) => letra.abrir(abierta === true));
    web.ipc.on("compartir", () => {
      if (copiarEnlace(JSON.parse(reproductor.estado()), clipboard)) enviar("copiado");
    });
    web.ipc.on("dormir", (_, modo) => temporizador.poner(modo));
    web.ipc.on("compacto", (_, si) => {
      compacto = si === true;
      ajustar();
      enviar("compacto", compacto);
      actualizar(); // los textos se miden con el ancho nuevo, también en pausa
    });
    web.ipc.on("orden", (_, orden) => {
      const admitida = reproductor.orden(JSON.stringify(orden));
      if (admitida) ordenar(admitida);
    });
    web.on("before-input-event", (e, tecla) => {
      if (tecla.type !== "keyDown" || tecla.isAutoRepeat) return;
      const letra = tecla.key.toLowerCase();
      if (letra === "escape" || (tecla.control && letra === "m")) {
        e.preventDefault();
        ventana.close();
      } else if (tecla.control && letra === "q") {
        e.preventDefault();
        app.quit();
      }
    });

    const dejarDeVigilar = vigilarTema(() => enviar("colores", colores()));
    // Tras una recarga se vuelve a quitar la barra; la segunda vez, por si el complemento que las
    // dibuja aún no se había cargado.
    let repetir;
    const dejarDeEscuchar = alRecargar(() => {
      quitarBarra();
      clearTimeout(repetir);
      repetir = setTimeout(quitarBarra, 1500);
    });
    ventana.on("closed", () => {
      dejarDeVigilar();
      dejarDeEscuchar();
      clearTimeout(repetir);
      clearTimeout(pendienteDeFijar);
      letra.abrir(false); // una respuesta que llegue tarde no va a la ventana siguiente
      ventana = undefined;
    });
    ventana.once("ready-to-show", () => {
      ventana.show();
      pendienteDeFijar = setTimeout(fijar, 300); // Hyprland tarda un instante en tener la ventana
    });
    ventana.loadFile(path.join(CARPETA, "index.html"));
  };

  return { actualizar, alternar: () => (ventana ? ventana.close() : abrir()) };
};

module.exports = { crearMini };
