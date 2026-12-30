//! Prototipo: abre la web de Apple Music en WebView2 y mide si suena la canción entera.

mod veredicto;

use std::{fs::File, io::Write, path::Path};

use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::WindowBuilder,
};
use veredicto::Mensaje;
use wry::{NewWindowResponse, WebContext, WebViewBuilder};

const WEB: &str = "https://music.apple.com/";

fn main() -> Result<(), Box<dyn std::error::Error>> {
    // En la carpeta del proyecto para que la sesión se conserve y sea fácil borrarla.
    let raiz = Path::new(env!("CARGO_MANIFEST_DIR"));
    let mut registro = File::create(raiz.join("prueba.log"))?;
    let mut contexto = WebContext::new(Some(raiz.join(".perfil")));

    let eventos = EventLoopBuilder::<Mensaje>::with_user_event().build();
    let ventana = WindowBuilder::new()
        .with_title("Anya: cargando Apple Music…")
        .with_inner_size(LogicalSize::new(1200.0, 800.0))
        .build(&eventos)?;

    let emisor = eventos.create_proxy();
    let constructor = WebViewBuilder::new_with_web_context(&mut contexto)
        .with_url(WEB)
        .with_initialization_script(include_str!("sonda.js"))
        // El inicio de sesión de Apple puede abrir una ventana emergente.
        .with_new_window_req_handler(|_, _| NewWindowResponse::Allow)
        .with_ipc_handler(move |peticion| {
            if peticion.uri().host() != Some("music.apple.com") {
                return;
            }
            if let Ok(mensaje) = serde_json::from_str(peticion.body()) {
                let _ = emisor.send_event(mensaje);
            }
        });

    #[cfg(not(target_os = "linux"))]
    let _vista = constructor.build(&ventana)?;
    #[cfg(target_os = "linux")]
    let _vista = {
        use tao::platform::unix::WindowExtUnix;
        use wry::WebViewBuilderExtUnix;
        constructor.build_gtk(ventana.default_vbox().ok_or("ventana sin contenedor GTK")?)?
    };

    let mut anotar = move |linea: String| {
        println!("{linea}");
        let _ = writeln!(registro, "{linea}");
    };
    let mut ultimo = None;

    eventos.run(move |evento, _, control| {
        *control = ControlFlow::Wait;
        match evento {
            Event::UserEvent(Mensaje::Drm { widevine, playready }) => {
                anotar(format!("DRM disponible: Widevine={widevine} PlayReady={playready}"));
            }
            Event::UserEvent(Mensaje::Error { codigo }) => {
                anotar(format!("Error de reproducción: {codigo}"));
                ventana.set_title(&format!("Anya: error de reproducción {codigo}"));
            }
            Event::UserEvent(Mensaje::Estado(estado)) => {
                let actual = (estado.veredicto(), estado.titulo.clone());
                if ultimo.as_ref() != Some(&actual) {
                    let texto = actual.0.texto();
                    ventana.set_title(&format!("Anya: {texto}"));
                    anotar(format!(
                        "{texto} | {} | posición {:.0} s, audio {:.0} s, canción {:.0} s",
                        estado.titulo.as_deref().unwrap_or("-"),
                        estado.posicion, estado.duracion, estado.catalogo,
                    ));
                    ultimo = Some(actual);
                }
            }
            Event::WindowEvent { event: WindowEvent::CloseRequested, .. } => {
                *control = ControlFlow::Exit;
            }
            _ => {}
        }
    })
}
