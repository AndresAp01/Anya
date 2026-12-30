#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod catalogo;
mod hoja;
mod navegacion;
mod temas;
mod titulo;

use std::{
    path::{Path, PathBuf},
    sync::Mutex,
};

use nucleo::{Evento, Reproductor};
use tauri::{
    App, AppHandle, Manager, State, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    webview::{NewWindowResponse, PageLoadEvent},
};
use temas::Temas;

const WEB: &str = "https://music.apple.com/";

fn main() {
    tauri::Builder::default()
        .manage(Mutex::new(Reproductor::default()))
        .invoke_handler(tauri::generate_handler![
            evento,
            temas::abrir_temas,
            temas::tema_incompatible,
            temas::ver_temas,
            temas::elegir_tema,
            temas::previsualizar_tema,
            temas::guardar_tema,
            temas::importar_tema,
            temas::instrucciones_ia,
            temas::abrir_carpeta,
        ])
        .setup(|app| {
            app.manage(Temas::abrir(&carpeta_de_datos(app.handle())?)?);
            if let Err(error) = temas::vigilar_carpeta(app.handle()) {
                eprintln!("Los cambios en los archivos de tema no se verán al momento: {error}");
            }
            temas::ofrecer_la_primera_vez(&abrir_ventana(app)?)?;
            Ok(())
        })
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

fn abrir_ventana(app: &App) -> tauri::Result<WebviewWindow> {
    let puesto = app.state::<Temas>().puesto();
    let web = WebviewUrl::External(WEB.parse().expect("dirección válida"));
    let mut ventana = WebviewWindowBuilder::new(app, "principal", web)
        .title("Anya")
        .inner_size(1200.0, 800.0)
        .data_directory(carpeta_de_datos(app.handle())?)
        .theme(temas::claro_u_oscuro(puesto.as_ref()))
        .initialization_script(temas::guion_inicial(puesto.as_ref()))
        .initialization_script(include_str!("tema.js"))
        .initialization_script(include_str!("puente.js"))
        .initialization_script(include_str!("precarga.js"))
        // El guion inicial lleva el tema de cuando se abrió Anya. Si luego se eligió otro, cada
        // página nueva lo necesita.
        .on_page_load(|ventana, pagina| {
            if pagina.event() == PageLoadEvent::Started {
                let puesto = ventana.state::<Temas>().puesto();
                let _ = ventana.eval(temas::guion_de_cambio(puesto.as_ref()));
            }
        })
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
        });
    if let Some(color) = temas::color_de_fondo(puesto.as_ref()) {
        ventana = ventana.background_color(color);
    }
    ventana.build()
}

/// Dónde se guardan la sesión de Apple y los temas. Al desarrollar se usa `.perfil`, en la
/// carpeta del proyecto, para no mezclarlos con los de la aplicación instalada.
fn carpeta_de_datos(app: &AppHandle) -> tauri::Result<PathBuf> {
    if cfg!(debug_assertions) {
        Ok(Path::new(env!("CARGO_MANIFEST_DIR")).join("../.perfil"))
    } else {
        app.path().app_local_data_dir()
    }
}
