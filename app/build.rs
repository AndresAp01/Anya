mod recursos;

use std::error::Error;

use tauri_build::{AppManifest, Attributes};
use tauri_utils::platform::WINDOWS_APP_ICON_RESOURCE_ID;

fn main() -> Result<(), Box<dyn Error>> {
    if recursos::me_llaman_windres() {
        return recursos::hacer_de_windres(
            include_bytes!("icons/icon.ico"),
            WINDOWS_APP_ICON_RESOURCE_ID,
            include_str!("manifiesto.xml"),
        );
    }
    recursos::preparar()?;
    // Declarar las órdenes hace que Tauri las rechace si ningún permiso las autoriza.
    let ordenes = AppManifest::new().commands(&["evento"]);
    tauri_build::try_build(Attributes::new().app_manifest(ordenes))?;
    Ok(())
}
