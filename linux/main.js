// Anya para Linux: la web de Apple Music en una ventana propia, con Widevine (Electron de
// castLabs). El equivalente en Windows es `app/src/main.rs`.
const { app, BrowserWindow, Menu, Tray, components, nativeImage, ipcMain, session, shell } = require("electron");
const fs = require("node:fs");
const path = require("node:path");

const { Reproductor } = require("./nucleo.node");
const { estaActivo, activar, desactivar } = require("./lib/arranque");
const { guion: guionDeCalentar } = require("./lib/calentar");
const { crearCiclo } = require("./lib/ciclo");
const { ICONOS, leerElegido, guardarElegido, rutas, ponerEnLanzador } = require("./lib/iconos");
const { crearReceptor } = require("./lib/mensajes");
const { crearMini } = require("./lib/mini");
const { crearRecuperador } = require("./lib/recuperar");
const { esDeApple, puedeAbrirFuera, esFalloDeRed, permisoConcedido } = require("./lib/navegacion");

const WEB = "https://music.apple.com/";
const GUIONES = ["puente.js", "precarga.js"].map((nombre) =>
  fs.readFileSync(path.join(__dirname, "..", "app", "src", nombre), "utf8"));

app.setName("anya");
// Al desarrollar, la sesión de Apple va a `.perfil`, como en Windows.
if (process.argv.includes("--dev")) app.setPath("userData", path.join(__dirname, "..", ".perfil"));

let ciclo; // de la única ventana
let bandeja; // sin una referencia, el icono desaparece
let mini;
const reproductor = new Reproductor();

const iconoElegido = () => rutas(leerElegido(app.getPath("userData")));
const ponerIcono = (ventana) => {
  const { grande, bandeja: pequeno } = iconoElegido();
  bandeja?.setImage(pequeno);
  ventana?.setIcon(grande);
  ponerEnLanzador(
    path.join(process.env.XDG_DATA_HOME || path.join(app.getPath("home"), ".local", "share"), "applications", "anya.desktop"),
    __dirname, grande);
};

const abrirFuera = (url) => {
  if (puedeAbrirFuera(url)) {
    shell.openExternal(url).catch((e) => console.error("No se pudo abrir el enlace:", e.message));
  }
};

// Vale también para las ventanas emergentes del inicio de sesión.
app.on("web-contents-created", (_, contenido) => {
  const vigilar = (evento) => {
    if (evento.isMainFrame && !esDeApple(evento.url)) {
      evento.preventDefault();
      abrirFuera(evento.url);
    }
  };
  contenido.on("will-navigate", vigilar);
  contenido.on("will-redirect", vigilar);
  contenido.setWindowOpenHandler(({ url }) => {
    if (esDeApple(url) || url === "about:blank") return { action: "allow" };
    abrirFuera(url);
    return { action: "deny" };
  });
  // La web de Apple pide confirmar antes de salir y Electron, en vez de preguntar, no cierra.
  contenido.on("will-prevent-unload", (evento) => evento.preventDefault());
});

function crearVentana({ oculta = false } = {}) {
  const ventana = new BrowserWindow({
    width: 1200,
    height: 800,
    title: "Anya",
    show: !oculta,
    autoHideMenuBar: true,
    backgroundColor: "#1f1f23",
    icon: iconoElegido().grande,
    webPreferences: { preload: path.join(__dirname, "preload.js"), sandbox: true, contextIsolation: true },
  });
  ventana.removeMenu();
  ciclo = crearCiclo(ventana, app);
  ventana.on("close", (e) => ciclo.alCerrar(e));
  const web = ventana.webContents;
  // Apple trata distinto a los navegadores que no reconoce.
  web.setUserAgent(web.getUserAgent().replace(/ (Electron|anya)\/\S+/g, ""));

  mini = crearMini(reproductor, (orden) =>
    web.executeJavaScript(`window.__anyaOrden?.(${orden})`).catch(() => {}));
  const recibir = crearReceptor(reproductor, (titulo) => ventana.setTitle(titulo), () => mini.actualizar());
  web.ipc.handle("evento", (e, evento) =>
    recibir(e.senderFrame?.url ?? "", e.senderFrame === web.mainFrame, evento));
  // El título lo pone Anya, no la página.
  ventana.on("page-title-updated", (e) => e.preventDefault());

  if (oculta) {
    // Si se abre a medias, el recorrido se detiene.
    ventana.once("show", () => web.executeJavaScript("window.__anyaAbierta = true").catch(() => {}));
    web.once("did-finish-load", () => {
      if (!ventana.isVisible()) web.executeJavaScript(guionDeCalentar).catch(() => {});
    });
  }

  const recuperar = crearRecuperador(() => ventana.loadURL(WEB).catch(() => {}));
  web.on("render-process-gone", (_, { reason }) => recuperar(reason));

  web.on("did-fail-load", (_, codigo, _descripcion, _url, esMarcoPrincipal) => {
    if (esFalloDeRed(codigo, esMarcoPrincipal)) ventana.loadFile(path.join(__dirname, "sin-red.html"));
  });
  web.on("before-input-event", (e, tecla) => {
    if (tecla.type !== "keyDown" || tecla.isAutoRepeat || !tecla.control) return;
    const atajo = { q: () => ciclo.salir(), m: () => mini.alternar() }[tecla.key.toLowerCase()];
    if (atajo) {
      e.preventDefault();
      atajo();
    }
  });

  ventana.loadURL(WEB).catch(() => {}); // el fallo lo trata `did-fail-load`
  return ventana;
}

const CARPETA_DE_ARRANQUE = path.join(app.getPath("appData"), "autostart");

function crearBandeja(ventana) {
  bandeja = new Tray(iconoElegido().bandeja);
  ponerIcono(ventana);
  bandeja.setToolTip("Anya");
  bandeja.setContextMenu(Menu.buildFromTemplate([
    { label: "Abrir Anya", click: () => ciclo.mostrar() },
    { label: "Minirreproductor", click: () => mini.alternar() },
    {
      label: "Abrir al iniciar sesión",
      type: "checkbox",
      checked: estaActivo(CARPETA_DE_ARRANQUE),
      click: ({ checked }) => checked
        ? activar(CARPETA_DE_ARRANQUE, `"${process.execPath}" "${__dirname}"`)
        : desactivar(CARPETA_DE_ARRANQUE),
    },
    {
      label: "Icono",
      submenu: ICONOS.map(({ id, nombre }) => ({
        label: nombre,
        type: "radio",
        checked: id === leerElegido(app.getPath("userData")),
        icon: nativeImage.createFromPath(rutas(id).bandeja).resize({ width: 16, height: 16 }),
        click: () => {
          guardarElegido(app.getPath("userData"), id);
          ponerIcono(ventana);
        },
      })),
    },
    { label: "Salir", click: () => ciclo.salir() },
  ]));
  bandeja.on("click", () => ciclo.mostrar());
}

function iniciar() {
  app.whenReady().then(async () => {
    ipcMain.on("guiones", (e) => { e.returnValue = GUIONES; });
    session.defaultSession.setPermissionRequestHandler((_, permiso, responder, detalles) =>
      responder(permisoConcedido(permiso, detalles.requestingUrl)));
    session.defaultSession.setPermissionCheckHandler((_, permiso, origen) =>
      permisoConcedido(permiso, origen));
    try {
      await components.whenReady(); // descarga Widevine la primera vez
    } catch (e) {
      console.error("No se pudo preparar el DRM; no sonarán las canciones completas:", e);
    }
    crearBandeja(crearVentana({ oculta: process.argv.includes("--oculta") }));
  });
  app.on("before-quit", () => ciclo?.prepararSalida());
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", (_, argumentos) => {
    if (!argumentos.includes("--oculta")) ciclo?.mostrar();
  });
  iniciar();
}
