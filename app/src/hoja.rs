//! Convierte un tema en CSS para la web de Apple Music. Es lo único que hay que corregir si
//! Apple cambia los nombres de sus colores. Un `Tema` solo tiene colores ya revisados, así que
//! nada de lo que escriba su autor llega a este CSS.

use std::fmt::Write;

use nucleo::tema::{Color, Tema};

pub fn css(t: &Tema) -> String {
    let texto = t.texto.to_string();
    let secundario = t.secundario.to_string();
    let tenue = t.tenue.to_string();
    let acento = t.acento.to_string();
    let fondo = t.fondo.to_string();
    let panel = t.panel.to_string();
    let elevado = t.elevado.to_string();
    let sobre_acento = t.sobre_acento.to_string();

    let general = variables(&[
        // Fondos. Apple pinta cada álbum con `joe-color`, el color de su portada.
        ("pageBG", &fondo),
        ("pageBG-rgb", &cifras(t.fondo)),
        ("joe-color", &fondo),
        ("systemHeaderMaterialSover", &alfa(t.fondo, 0.85)),
        ("opaqueShelfBG", &panel),
        ("opaqueShelfBG-blended-plusD", &panel),
        ("fallbackMaterialBG", &panel),
        ("footerBg", &panel),
        ("navSidebarBG", &panel),
        ("playerBackground", &alfa(t.panel, 0.88)),
        ("glassMaterialBackground", &alfa(t.panel, 0.82)),
        ("systemStandardThickMaterialSover", &alfa(t.panel, 0.9)),
        ("systemStandardThinMaterialSover", &alfa(t.panel, 0.8)),
        ("genericJoeColor", &elevado),
        ("systemGroupedBackgroundSecondary", &elevado),
        ("shelfBG", &alfa(t.texto, 0.05)),
        ("tracklistHoverColor", &alfa(t.texto, 0.08)),
        // Textos y líneas.
        ("systemPrimary", &texto),
        ("systemPrimary-vibrant", &texto),
        ("systemSecondary", &secundario),
        ("systemSecondary-vibrant", &secundario),
        ("systemTertiary", &tenue),
        ("systemQuaternary", &alfa(t.texto, 0.16)),
        ("systemQuinary", &alfa(t.texto, 0.08)),
        ("labelDivider", &alfa(t.texto, 0.2)),
        // Acento. `keyColor` es el color de los enlaces, que Apple deja como el texto.
        ("keyColor", &texto),
        ("keyColor-rgb", &cifras(t.acento)),
        ("keyColorBG", &acento),
        ("keyAccentColor", &acento),
        ("musicKeyColor", &acento),
        ("selectionColor", &alfa(t.acento, 0.3)),
        ("button-pill-background-color", &acento),
        ("button-pill-color", &sobre_acento),
    ]);

    // La cabecera de álbumes y listas usa blanco o negro según la portada, no según el fondo.
    let mut cabecera = String::new();
    for (tono, valor) in [
        ("Primary", &texto),
        ("Secondary", &secundario),
        ("Tertiary", &tenue),
    ] {
        for lado in ["Dark", "Light"] {
            for nombre in [
                format!("system{tono}-on{lado}"),
                format!("system{tono}-vibrantOn{lado}"),
                format!("system{tono}-vibrantOn{lado}-blended-plusL"),
                format!("system{tono}-vibrantOn{lado}-blended-plusD"),
            ] {
                cabecera += &variables(&[(&nombre, valor)]);
            }
        }
    }

    // La letra que no suena usa el color tenue y Apple además la difumina. En temas claros
    // no se leería.
    let letra = if t.oscuro {
        String::new()
    } else {
        format!("*{{--lyrics-line-color:color-mix(in srgb,{texto} 70%,{panel}) !important}}\n")
    };

    // `overrride` va con tres erres: así lo escribe Apple.
    // Con `*` y no solo `:root`: la web vuelve a declarar algunos colores más adentro.
    format!(
        r#"*,*::before,*::after{{{general}}}
*{{scrollbar-color:{secundario} {fondo} !important}}
.navigation,.chrome-volume__slider{{background-color:{panel} !important}}
[class*="container-detail-header--"],[class*="container-detail-header--"] *{{{cabecera}}}
[class*="container-detail-header--"] :not([class*="artwork"]),[class*="artist-featured"],[class*="artist-upcoming"]{{mix-blend-mode:normal !important}}
[class*="artist-expression-header__name"]{{color:{texto} !important}}
[class*="songs-list-row--selected"],[class*="songs-list-row--selected"] *{{color:{texto} !important;{fila}}}
[class*="primary-actions__button--shuffle"],[class*="primary-actions__button--shuffle"] *{{--button-action-fill-overrride:{texto} !important}}
.banner-container{{background-color:{elevado} !important;color:{texto} !important}}
.banner-container .select-button{{background-color:{acento} !important;color:{sobre_acento} !important}}
.banner-container .dropdown-button{{background-color:{panel} !important;color:{texto} !important}}
.banner-container .dropdown-button svg,.banner-container .close-button svg{{fill:currentColor !important}}
[class*="artist-detail-header__buttons"] button{{--button-action-color:{texto} !important}}
[class*="side-panel-controls__clear"]{{color:{texto} !important}}
[class*="skip__button"] svg{{fill:currentColor !important}}
[class*="skip__button"]:disabled svg{{fill:{tenue} !important}}
{letra}"#,
        fila = variables(&[
            ("linkColor", &texto),
            ("explicitFillOverride", &texto),
            ("contextMenuEllipsisFillOverride", &texto),
            ("addToLibraryFillOverride", &texto),
        ]),
    )
}

fn variables(pares: &[(&str, &str)]) -> String {
    pares
        .iter()
        .fold(String::new(), |mut css, (nombre, valor)| {
            let _ = write!(css, "--{nombre}:{valor} !important;");
            css
        })
}

fn cifras(Color([r, g, b]): Color) -> String {
    format!("{r}, {g}, {b}")
}

fn alfa(color: Color, opacidad: f64) -> String {
    format!("rgba({}, {opacidad})", cifras(color))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn el_css_lleva_los_colores_y_nada_del_nombre() {
        let archivo = "name = \"}</style><script>\"\nbackground = \"#1a1b26\"\nforeground = \"#c0caf5\"\naccent = \"#7aa2f7\"";
        let css = css(&Tema::leer(archivo, "x").unwrap());
        assert!(css.contains("--pageBG:#1a1b26 !important;"));
        assert!(css.contains("--pageBG-rgb:26, 27, 38 !important;"));
        assert!(css.contains("--keyAccentColor:#7aa2f7 !important;"));
        assert!(!css.contains("--lyrics-line-color"));
        assert!(!css.contains("script") && !css.contains("url("));
        assert_eq!(css.matches('{').count(), css.matches('}').count());
    }
}
