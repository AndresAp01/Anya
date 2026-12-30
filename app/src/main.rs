#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod navegacion;
mod titulo;

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};

use nucleo::{Evento, Reproductor};
use tauri::{
    App, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    webview::NewWindowResponse,
};

const WEB: &str = "https://music.apple.com/";

fn main() {
    tauri::Builder::default()
        .manage(Mutex::new(Reproductor::default()))
        .invoke_handler(tauri::generate_handler![evento])
        .setup(|app| Ok(abrir_ventana(app)?))
        .run(tauri::generate_context!())
        .expect("no se pudo iniciar Anya");
}

/// Recibe los mensajes de `puente.js`. Tauri comprueba antes que vengan de Apple Music
/// (`capabilities/web-de-apple.json`) y rechaza los que no son un `Evento`.
#[tauri::command]
fn evento(evento: Evento, ventana: WebviewWindow, reproductor: State<Mutex<Reproductor>>) {
    let mut reproductor = reproductor.lock().unwrap();
    let anterior = titulo::titulo(&reproductor);
    if !reproductor.aplicar(evento) {
        return;
    }
    let actual = titulo::titulo(&reproductor);
    if actual != anterior {
        let _ = ventana.set_title(&actual);
    }
}

fn abrir_ventana(app: &App) -> tauri::Result<()> {
    let web = WebviewUrl::External(WEB.parse().expect("dirección válida"));
    WebviewWindowBuilder::new(app, "principal", web)
        .title("Anya")
        .inner_size(1200.0, 800.0)
        .data_directory(carpeta_de_sesion(app)?)
        .initialization_script(include_str!("puente.js"))
        .initialization_script(include_str!("precarga.js"))
        .on_navigation(|url| {
            let dentro = navegacion::es_de_apple(url);
            if !dentro {
                navegacion::abrir_fuera(url);
            }
            dentro
        })
        // El inicio de sesión de Apple puede abrir una ventana emergente, a veces en blanco.
        .on_new_window(|url, _| {
            if navegacion::es_de_apple(&url) || url.as_str() == "about:blank" {
                return NewWindowResponse::Allow;
            }
            navegacion::abrir_fuera(&url);
            NewWindowResponse::Deny
        })
        .build()?;
    Ok(())
}

/// Dónde guarda WebView2 la sesión de Apple. Al desarrollar se usa `.perfil`, en la carpeta
/// del proyecto, para no mezclarla con la de la aplicación instalada.
fn carpeta_de_sesion(app: &App) -> tauri::Result<PathBuf> {
    if cfg!(debug_assertions) {
        Ok(Path::new(env!("CARGO_MANIFEST_DIR")).join("../.perfil"))
    } else {
        app.path().app_local_data_dir()
    }
}
