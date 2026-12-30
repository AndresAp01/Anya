//! Sustituto de `windres`, el compilador de recursos que Rust sin Visual Studio no trae.
//!
//! `tauri-build` lo llama para incrustar el icono y el manifiesto. `build.rs` se copia a sí
//! mismo con el nombre `windres.exe` y, cuando lo llaman así, escribe esos dos recursos.
//! Lo demás del `.rc` (nombre y versión en las propiedades del archivo) se omite.

use std::{env, error::Error, fs, path::Path};

const ICONO: u16 = 3;
const GRUPO_DE_ICONOS: u16 = 14;
const MANIFIESTO: u16 = 24;

/// Pone el sustituto en el PATH si hace falta. No cambia nada si hay un `windres` real.
pub fn preparar() -> Result<(), Box<dyn Error>> {
    let sin_visual_studio = env::var("TARGET")?.ends_with("-gnullvm");
    let rutas = env::var_os("PATH").unwrap_or_default();
    if !sin_visual_studio || env::split_paths(&rutas).any(|r| r.join("windres.exe").exists()) {
        return Ok(());
    }
    let carpeta = Path::new(&env::var("OUT_DIR")?).join("herramientas");
    fs::create_dir_all(&carpeta)?;
    fs::copy(env::current_exe()?, carpeta.join("windres.exe"))?;
    let nuevas = env::join_paths(std::iter::once(carpeta).chain(env::split_paths(&rutas)))?;
    // SAFETY: el script de compilación tiene un solo hilo en este punto.
    unsafe { env::set_var("PATH", nuevas) };
    Ok(())
}

pub fn me_llaman_windres() -> bool {
    env::current_exe().is_ok_and(|r| r.file_stem().is_some_and(|n| n == "windres"))
}

/// Hace de `windres --output <archivo>`. Sin argumentos no hace nada: así comprueba
/// `embed-resource` si el programa existe.
pub fn hacer_de_windres(ico: &[u8], id_icono: u16, manifiesto: &str) -> Result<(), Box<dyn Error>> {
    let mut argumentos = env::args().skip_while(|a| a != "--output");
    if let Some(salida) = argumentos.nth(1) {
        fs::write(salida, archivo_res(ico, id_icono, manifiesto)?)?;
    }
    Ok(())
}

/// Formato: https://learn.microsoft.com/windows/win32/menurc/resource-file-formats
fn archivo_res(ico: &[u8], id_icono: u16, manifiesto: &str) -> Result<Vec<u8>, Box<dyn Error>> {
    let mut res = Vec::new();
    recurso(&mut res, 0, 0, &[]);

    // Un .ico es una cabecera de 6 bytes, una entrada de 16 por imagen y las imágenes. En un
    // ejecutable cada imagen va aparte y su entrada termina con el número de la imagen.
    let leer = |desde: usize, n: usize| ico.get(desde..desde + n).ok_or("icono .ico incompleto");
    let cuantas = u16::from_le_bytes(leer(4, 2)?.try_into()?);
    let mut grupo = leer(0, 6)?.to_vec();
    for i in 0..cuantas {
        let entrada = leer(6 + 16 * usize::from(i), 16)?;
        let tamano = u32::from_le_bytes(entrada[8..12].try_into()?) as usize;
        let inicio = u32::from_le_bytes(entrada[12..16].try_into()?) as usize;
        recurso(&mut res, ICONO, i + 1, leer(inicio, tamano)?);
        grupo.extend(&entrada[..12]);
        grupo.extend((i + 1).to_le_bytes());
    }
    recurso(&mut res, GRUPO_DE_ICONOS, id_icono, &grupo);
    recurso(&mut res, MANIFIESTO, 1, manifiesto.as_bytes());
    Ok(res)
}

fn recurso(res: &mut Vec<u8>, tipo: u16, id: u16, datos: &[u8]) {
    const CABECERA: u32 = 32;
    res.extend((datos.len() as u32).to_le_bytes());
    res.extend(CABECERA.to_le_bytes());
    for numero in [tipo, id] {
        res.extend(0xFFFF_u16.to_le_bytes());
        res.extend(numero.to_le_bytes());
    }
    res.extend([0; 16]); // versión, opciones e idioma: sin especificar
    res.extend(datos);
    res.resize(res.len().next_multiple_of(4), 0);
}
