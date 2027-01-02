//! Aplica los temas a las ventanas y atiende a la ventana de temas.

use std::{
    path::Path,
    sync::{Mutex, mpsc},
    thread,
    time::Duration,
};

use notify::{EventKind, RecursiveMode, Watcher};
use nucleo::tema::{Color, Tema};
use serde::Serialize;
use tauri::{
    AppHandle, Manager, State, Theme, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    window::Color as ColorDeVentana,
};

use crate::{
    catalogo::{Catalogo, Descartado, Entrada, INSTRUCCIONES, ORIGINAL},
    hoja,
};

const VENTANA: &str = "temas";

pub struct Temas {
    catalogo: Catalogo,
    estado: Mutex<Estado>,
}

#[derive(Default)]
struct Estado {
    /// Lo que se ve ahora en la web. `None` es la web como la hace Apple.
    puesto: Option<Tema>,
    /// Hay cambios a la vista que el usuario no ha guardado.
    borrador: bool,
    /// La web de Apple cambió y los temas no encajan con ella.
    incompatible: bool,
}

/// Lo que dibuja la ventana de temas.
#[derive(Serialize)]
pub struct Vista {
    temas: Vec<Entrada>,
    descartados: Vec<Descartado>,
    elegido: String,
    incompatible: bool,
}

impl Temas {
    pub fn abrir(datos: &Path) -> std::io::Result<Self> {
        let catalogo = Catalogo::abrir(datos)?;
        let puesto = catalogo
            .elegido()
            .and_then(|id| para_la_web(&catalogo, &id));
        Ok(Self {
            catalogo,
            estado: Mutex::new(Estado {
                puesto,
                ..Default::default()
            }),
        })
    }

    pub fn puesto(&self) -> Option<Tema> {
        self.estado.lock().unwrap().puesto.clone()
    }

    pub fn es_la_primera_vez(&self) -> bool {
        self.catalogo.elegido().is_none()
    }

    fn elegido(&self) -> String {
        self.catalogo.elegido().unwrap_or(ORIGINAL.into())
    }

    fn vista(&self) -> Vista {
        let (temas, descartados) = self.catalogo.listar();
        let elegido = self.elegido();
        // El archivo del elegido pudo borrarse a mano.
        let elegido = if temas.iter().any(|t| t.id == elegido) {
            elegido
        } else {
            ORIGINAL.into()
        };
        let incompatible = self.estado.lock().unwrap().incompatible;
        Vista {
            temas,
            descartados,
            elegido,
            incompatible,
        }
    }
}

fn para_la_web(catalogo: &Catalogo, id: &str) -> Option<Tema> {
    if id == ORIGINAL {
        None
    } else {
        catalogo.buscar(id).map(|e| e.tema)
    }
}

/// Guion que se ejecuta en la web antes que `tema.js` para que no se vea sin tema al abrir.
pub fn guion_inicial(tema: Option<&Tema>) -> String {
    format!(
        "if (window.__anyaCss === undefined) window.__anyaCss = {};",
        css_en_js(tema)
    )
}

/// Guion que cambia el tema de una página abierta, o que lo deja listo si aún está cargando.
pub fn guion_de_cambio(tema: Option<&Tema>) -> String {
    format!(
        "window.__anyaCss = {}; window.__anyaTema?.(window.__anyaCss);",
        css_en_js(tema)
    )
}

fn css_en_js(tema: Option<&Tema>) -> String {
    serde_json::to_string(&tema.map(hoja::css)).expect("un texto siempre se puede escribir")
}

pub fn claro_u_oscuro(tema: Option<&Tema>) -> Option<Theme> {
    tema.map(|t| if t.oscuro { Theme::Dark } else { Theme::Light })
}

pub fn color_de_fondo(tema: Option<&Tema>) -> Option<ColorDeVentana> {
    tema.map(|t| {
        let Color([r, g, b]) = t.fondo;
        ColorDeVentana(r, g, b, 255)
    })
}

fn poner(app: &AppHandle, tema: Option<Tema>, borrador: bool) {
    {
        let mut estado = app.state::<Temas>().inner().estado.lock().unwrap();
        estado.borrador = borrador;
        if estado.puesto == tema {
            return;
        }
        estado.puesto = tema.clone();
    }
    let tema = tema.as_ref();
    for ventana in app.webview_windows().values() {
        // La web elige con esto entre sus colores claros y oscuros.
        let _ = ventana.set_theme(claro_u_oscuro(tema));
        let _ = ventana.set_background_color(color_de_fondo(tema));
    }
    if let Some(principal) = app.get_webview_window("principal") {
        let _ = principal.eval(guion_de_cambio(tema));
    }
}

fn poner_elegido(app: &AppHandle) {
    let temas = app.state::<Temas>();
    poner(app, para_la_web(&temas.catalogo, &temas.elegido()), false);
}

/// Abre la ventana de temas o la trae al frente.
pub fn mostrar(app: &AppHandle) -> tauri::Result<()> {
    if let Some(ventana) = app.get_webview_window(VENTANA) {
        ventana.unminimize()?;
        return ventana.set_focus();
    }
    let puesto = app.state::<Temas>().puesto();
    let mut ventana = WebviewWindowBuilder::new(app, VENTANA, WebviewUrl::App("temas.html".into()))
        .title("Temas de Anya")
        .inner_size(460.0, 720.0)
        .min_inner_size(340.0, 420.0)
        // La misma carpeta que la web de Apple: con otra se abriría otro motor entero.
        .data_directory(crate::carpeta_de_datos(app)?)
        .theme(claro_u_oscuro(puesto.as_ref()));
    if let Some(color) = color_de_fondo(puesto.as_ref()) {
        ventana = ventana.background_color(color);
    }
    if let Some(principal) = app.get_webview_window("principal") {
        // Así queda delante de la música, y cerrar Anya cierra también los temas.
        ventana = ventana.parent(&principal)?;
        let app = app.clone();
        principal.on_window_event(move |evento| {
            if let (WindowEvent::Destroyed, Some(temas)) = (evento, app.get_webview_window(VENTANA)) {
                let _ = temas.close();
            }
        });
    }
    let ventana = ventana.build()?;
    let app = app.clone();
    ventana.on_window_event(move |evento| {
        // Cerrar sin guardar deshace la vista previa.
        if matches!(evento, WindowEvent::Destroyed) {
            poner_elegido(&app);
        }
    });
    Ok(())
}

/// Aplica los cambios que se hagan en los archivos de la carpeta, a mano o con una IA.
pub fn vigilar_carpeta(app: &AppHandle) -> notify::Result<()> {
    let (avisar, avisos) = mpsc::channel();
    let mut vigia = notify::recommended_watcher(move |evento: notify::Result<notify::Event>| {
        let cambio = evento.is_ok_and(|e| {
            matches!(
                e.kind,
                EventKind::Create(_) | EventKind::Modify(_) | EventKind::Remove(_)
            )
        });
        if cambio {
            let _ = avisar.send(());
        }
    })?;
    vigia.watch(
        &app.state::<Temas>().catalogo.carpeta,
        RecursiveMode::NonRecursive,
    )?;

    let app = app.clone();
    thread::spawn(move || {
        let _vigia = vigia; // deja de vigilar si se suelta
        while avisos.recv().is_ok() {
            // Guardar un archivo produce varios avisos seguidos.
            while avisos.recv_timeout(Duration::from_millis(150)).is_ok() {}
            releer(&app);
        }
    });
    Ok(())
}

fn releer(app: &AppHandle) {
    let temas = app.state::<Temas>();
    let elegido = temas.elegido();
    // Si el archivo quedó a medias, se sigue viendo el tema anterior.
    let existe = elegido == ORIGINAL || temas.catalogo.buscar(&elegido).is_some();
    let borrador = temas.estado.lock().unwrap().borrador;
    if existe && !borrador {
        poner_elegido(app);
    }
    if let Some(ventana) = app.get_webview_window(VENTANA) {
        let _ = ventana.eval("window.releer?.()");
    }
}

// Órdenes de la web de Apple.

// Asíncronas porque en Windows una orden normal no puede abrir ventanas.
#[tauri::command]
pub async fn abrir_temas(app: AppHandle) -> Result<(), String> {
    mostrar(&app).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn tema_incompatible(app: AppHandle) -> Result<(), String> {
    app.state::<Temas>().estado.lock().unwrap().incompatible = true;
    mostrar(&app).map_err(|e| e.to_string())
}

// Órdenes de la ventana de temas.

#[tauri::command]
pub fn ver_temas(temas: State<Temas>) -> Vista {
    temas.vista()
}

#[tauri::command]
pub fn elegir_tema(app: AppHandle, temas: State<Temas>, id: &str) -> Result<Vista, String> {
    if temas.catalogo.buscar(id).is_none() {
        return Err("Ese tema ya no está.".into());
    }
    temas
        .catalogo
        .elegir(id)
        .map_err(|e| format!("No se pudo guardar la elección: {e}"))?;
    poner_elegido(&app);
    Ok(temas.vista())
}

/// Muestra unos colores sin guardarlos y devuelve el tema ya corregido.
#[tauri::command]
pub fn previsualizar_tema(
    app: AppHandle,
    fondo: &str,
    texto: &str,
    acento: &str,
) -> Result<Tema, String> {
    let tema = borrador("Borrador", fondo, texto, acento)?;
    poner(&app, Some(tema.clone()), true);
    Ok(tema)
}

#[tauri::command]
pub fn guardar_tema(
    app: AppHandle,
    temas: State<Temas>,
    nombre: &str,
    fondo: &str,
    texto: &str,
    acento: &str,
) -> Result<Vista, String> {
    let tema = borrador(nombre, fondo, texto, acento)?;
    guardar_y_elegir(&app, &temas, tema, Some(&temas.elegido()))
}

/// Guarda el tema que respondió una IA.
#[tauri::command]
pub fn importar_tema(
    app: AppHandle,
    temas: State<Temas>,
    respuesta: &str,
) -> Result<Vista, String> {
    let tema = Tema::leer_respuesta(respuesta).map_err(|motivo| format!("No sirve: {motivo}."))?;
    guardar_y_elegir(&app, &temas, tema, None)
}

#[tauri::command]
pub fn instrucciones_ia(idea: &str) -> String {
    format!(
        "{INSTRUCCIONES}\nIdea para el tema: {}\n\nResponde solo con el TOML.\n",
        idea.trim()
    )
}

#[tauri::command]
pub fn abrir_carpeta(temas: State<Temas>) -> Result<(), String> {
    open::that_detached(&temas.catalogo.carpeta)
        .map_err(|e| format!("No se pudo abrir la carpeta: {e}"))
}

fn borrador(nombre: &str, fondo: &str, texto: &str, acento: &str) -> Result<Tema, String> {
    match (Color::leer(fondo), Color::leer(texto), Color::leer(acento)) {
        (Some(fondo), Some(texto), Some(acento)) => Ok(Tema::nuevo(nombre, fondo, texto, acento)),
        _ => Err("Los colores se escriben como #1a2b3c.".into()),
    }
}

fn guardar_y_elegir(
    app: &AppHandle,
    temas: &Temas,
    tema: Tema,
    editado: Option<&str>,
) -> Result<Vista, String> {
    temas
        .catalogo
        .guardar(tema, editado)
        .and_then(|id| temas.catalogo.elegir(&id))
        .map_err(|e| format!("No se pudo guardar el tema: {e}"))?;
    poner_elegido(app);
    Ok(temas.vista())
}

/// La primera vez se ofrece elegir. Cerrar la ventana sin elegir también cuenta.
pub fn ofrecer_la_primera_vez(ventana: &WebviewWindow) -> tauri::Result<()> {
    let app = ventana.app_handle();
    let temas = app.state::<Temas>();
    if temas.es_la_primera_vez() && temas.catalogo.elegir(ORIGINAL).is_ok() {
        mostrar(app)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn el_css_viaja_como_un_texto_de_javascript() {
        let tema = Tema::nuevo("x", Color([0; 3]), Color([255; 3]), Color([255; 3]));
        let guion = guion_de_cambio(Some(&tema));
        let texto = guion.strip_prefix("window.__anyaCss = ").unwrap();
        let texto = texto
            .strip_suffix("; window.__anyaTema?.(window.__anyaCss);")
            .unwrap();
        assert_eq!(
            serde_json::from_str::<String>(texto).unwrap(),
            hoja::css(&tema)
        );
        assert!(guion_inicial(None).ends_with("window.__anyaCss = null;"));
    }
}
