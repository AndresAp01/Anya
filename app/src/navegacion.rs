//! Qué direcciones se abren dentro de Anya y cuáles en el navegador.

use tauri::Url;

pub fn es_de_apple(url: &Url) -> bool {
    url.scheme() == "https"
        && url.domain().is_some_and(|d| d == "apple.com" || d.ends_with(".apple.com"))
}

/// Abre un enlace en el navegador del usuario. Solo páginas web: la web de Apple no debe
/// poder abrir archivos ni otros programas.
pub fn abrir_fuera(url: &Url) {
    if matches!(url.scheme(), "http" | "https")
        && let Err(error) = open::that_detached(url.as_str())
    {
        eprintln!("No se pudo abrir el enlace en el navegador: {error}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn solo_acepta_dominios_de_apple_por_https() {
        let casos = [
            ("https://music.apple.com/us/new", true),
            ("https://idmsa.apple.com/", true),
            ("https://apple.com/", true),
            ("http://music.apple.com/", false),
            ("https://apple.com.ejemplo.net/", false),
            ("https://pineapple.com/", false),
            ("https://ejemplo.net/?u=music.apple.com", false),
            ("file:///C:/Windows", false),
        ];
        for (url, esperado) in casos {
            assert_eq!(es_de_apple(&url.parse().unwrap()), esperado, "{url}");
        }
    }
}
