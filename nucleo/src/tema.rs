//! Un tema es solo colores. Se lee de un archivo con los nombres del `colors.toml` de Omarchy
//! y lo que no sea un color se descarta, venga de una persona o de una IA.

use std::fmt;

use serde::{Serialize, Serializer};

/// Contraste mínimo del texto y de los iconos con su fondo, según WCAG 2.
const TEXTO: f64 = 4.5;
const ICONO: f64 = 3.0;
/// Un tema ocupa menos de 1 KB. Más que esto no es un tema.
const TAMANO_MAXIMO: usize = 64 * 1024;
const NOMBRE_MAXIMO: usize = 40;

const NEGRO: Color = Color([0; 3]);
const BLANCO: Color = Color([255; 3]);

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Color(pub [u8; 3]);

impl Color {
    /// Solo acepta `#rrggbb`.
    pub fn leer(texto: &str) -> Option<Self> {
        let cifras = texto.strip_prefix('#')?;
        if cifras.len() != 6 || !cifras.bytes().all(|b| b.is_ascii_hexdigit()) {
            return None;
        }
        let n = u32::from_str_radix(cifras, 16).ok()?;
        Some(Self([(n >> 16) as u8, (n >> 8) as u8, n as u8]))
    }

    /// `parte` de este color, de 0 a 1, y el resto del otro.
    pub fn mezclar(self, otro: Self, parte: f64) -> Self {
        Self(std::array::from_fn(|i| {
            (f64::from(self.0[i]) * parte + f64::from(otro.0[i]) * (1.0 - parte)).round() as u8
        }))
    }

    fn luminancia(self) -> f64 {
        let [r, g, b] = self.0.map(|v| {
            let v = f64::from(v) / 255.0;
            if v <= 0.03928 {
                v / 12.92
            } else {
                ((v + 0.055) / 1.055).powf(2.4)
            }
        });
        0.2126 * r + 0.7152 * g + 0.0722 * b
    }

    pub fn contraste(self, otro: Self) -> f64 {
        let (a, b) = (self.luminancia(), otro.luminancia());
        (a.max(b) + 0.05) / (a.min(b) + 0.05)
    }

    /// Blanco o negro, el que mejor se lea encima.
    fn encima(self) -> Self {
        if self.contraste(BLANCO) > self.contraste(NEGRO) {
            BLANCO
        } else {
            NEGRO
        }
    }

    /// Este color, acercado a blanco o negro lo justo para leerse sobre `fondo`.
    fn legible(self, fondo: Self, minimo: f64) -> Self {
        (0..=20)
            .map(|paso| self.mezclar(fondo.encima(), 1.0 - f64::from(paso) / 20.0))
            .find(|c| c.contraste(fondo) >= minimo)
            .unwrap_or(fondo.encima())
    }
}

impl fmt::Display for Color {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let [r, g, b] = self.0;
        write!(f, "#{r:02x}{g:02x}{b:02x}")
    }
}

impl Serialize for Color {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.collect_str(self)
    }
}

/// Un tema ya revisado: todos los textos se leen sobre su fondo.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Tema {
    pub nombre: String,
    pub oscuro: bool,
    pub fondo: Color,
    /// Menú y barra de reproducción.
    pub panel: Color,
    /// Tarjetas y filas marcadas.
    pub elevado: Color,
    pub texto: Color,
    pub secundario: Color,
    pub tenue: Color,
    pub acento: Color,
    pub sobre_acento: Color,
}

/// Colores que un archivo puede dar además de los tres necesarios.
#[derive(Default)]
struct Extras {
    panel: Option<Color>,
    elevado: Option<Color>,
}

impl Tema {
    /// Calcula un tema completo a partir de sus tres colores principales.
    pub fn nuevo(nombre: &str, fondo: Color, texto: Color, acento: Color) -> Self {
        Self::con_extras(nombre, fondo, texto, acento, Extras::default())
    }

    fn con_extras(nombre: &str, fondo: Color, texto: Color, acento: Color, extras: Extras) -> Self {
        let oscuro = fondo.encima() == BLANCO;
        let texto = texto.legible(fondo, TEXTO);
        // Si el texto no se lee también sobre estos dos, se usa el fondo principal.
        let util = |c: Color| {
            if texto.contraste(c) >= TEXTO {
                c
            } else {
                fondo
            }
        };
        let panel = extras
            .panel
            .unwrap_or(fondo.mezclar(NEGRO, if oscuro { 0.75 } else { 0.95 }));
        let panel = util(panel);
        let elevado = util(extras.elevado.unwrap_or(fondo.mezclar(texto, 0.9)));
        // El menos favorable de los dos fondos donde aparece texto.
        let peor = if texto.contraste(fondo) < texto.contraste(panel) {
            fondo
        } else {
            panel
        };
        let acento = acento.legible(peor, ICONO);
        Self {
            nombre: limpiar_nombre(nombre),
            oscuro,
            fondo,
            panel,
            elevado,
            texto,
            secundario: texto.mezclar(fondo, 0.72).legible(peor, TEXTO),
            tenue: texto.mezclar(fondo, 0.5),
            acento,
            sobre_acento: acento.encima(),
        }
    }

    /// Lee un archivo de tema. `nombre` se usa si el archivo no trae el suyo.
    pub fn leer(contenido: &str, nombre: &str) -> Result<Self, String> {
        if contenido.len() > TAMANO_MAXIMO {
            return Err("es demasiado grande para ser un tema".into());
        }
        let tabla: toml::Table = contenido
            .parse()
            .map_err(|_| "no tiene el formato de un tema".to_string())?;
        let color = |clave: &str| match tabla.get(clave) {
            None => Ok(None),
            Some(valor) => valor
                .as_str()
                .and_then(Color::leer)
                .map(Some)
                .ok_or(format!("«{clave}» no es un color como #1a2b3c")),
        };
        let necesario = |clave: &str| color(clave)?.ok_or(format!("falta el color «{clave}»"));

        let fondo = necesario("background")?;
        let texto = necesario("foreground")?;
        let acento = necesario("accent")?;
        let texto = color("bright_foreground")?.unwrap_or(texto);
        let extras = Extras {
            panel: color("dark_background")?,
            elevado: color("lighter_background")?,
        };
        let nombre = tabla.get("name").and_then(|n| n.as_str()).unwrap_or(nombre);
        Ok(Self::con_extras(nombre, fondo, texto, acento, extras))
    }

    /// Lee la respuesta de una IA, que puede traer frases o ``` alrededor del tema.
    pub fn leer_respuesta(respuesta: &str) -> Result<Self, String> {
        if respuesta.len() > TAMANO_MAXIMO {
            return Err("la respuesta es demasiado larga".into());
        }
        let lineas: Vec<&str> = respuesta
            .lines()
            .map(str::trim)
            .filter(|linea| {
                linea.split_once('=').is_some_and(|(clave, valor)| {
                    let clave = clave.trim();
                    !clave.is_empty()
                        && clave.bytes().all(|b| b.is_ascii_lowercase() || b == b'_')
                        && valor.trim_start().starts_with('"')
                })
            })
            .collect();
        if lineas.is_empty() {
            return Err("no hay ningún tema en ese texto".into());
        }
        Self::leer(&lineas.join("\n"), "Tema de IA")
    }

    /// El archivo que se guarda. También sirve como `colors.toml` de partida en Omarchy.
    pub fn escribir(&self) -> String {
        let mut tabla = toml::Table::new();
        for (clave, valor) in [
            ("name", self.nombre.clone()),
            ("mode", if self.oscuro { "dark" } else { "light" }.into()),
            ("background", self.fondo.to_string()),
            ("dark_background", self.panel.to_string()),
            ("lighter_background", self.elevado.to_string()),
            ("foreground", self.texto.to_string()),
            ("accent", self.acento.to_string()),
        ] {
            tabla.insert(clave.into(), valor.into());
        }
        tabla.to_string()
    }
}

fn limpiar_nombre(nombre: &str) -> String {
    let limpio: String = nombre
        .chars()
        .filter(|c| !c.is_control())
        .take(NOMBRE_MAXIMO)
        .collect();
    match limpio.trim() {
        "" => "Mi tema".into(),
        limpio => limpio.into(),
    }
}

/// Nombre de archivo seguro en Windows y Linux: letras sin tilde, números y guiones.
pub fn nombre_de_archivo(nombre: &str) -> String {
    let mut salida = String::new();
    for c in nombre.to_lowercase().chars() {
        let c = match c {
            'á' => 'a',
            'é' => 'e',
            'í' => 'i',
            'ó' => 'o',
            'ú' | 'ü' => 'u',
            'ñ' => 'n',
            c if c.is_ascii_alphanumeric() => c,
            _ => '-',
        };
        if c != '-' || !(salida.is_empty() || salida.ends_with('-')) {
            salida.push(c);
        }
    }
    let salida = salida.trim_end_matches('-');
    // Windows reserva nombres como «con» o «com1», todos de cuatro letras o menos.
    if salida.len() <= 4 {
        format!("tema-{salida}").trim_end_matches('-').into()
    } else {
        salida.into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const LLUVIA: &str = "name = \"Lluvia\"\nmode = \"dark\"\nbackground = \"#10141f\"\nforeground = \"#cfd8ea\"\naccent = \"#ff5fa2\"\n";

    fn color(texto: &str) -> Color {
        Color::leer(texto).unwrap()
    }

    fn se_lee(t: &Tema) {
        for fondo in [t.fondo, t.panel] {
            assert!(t.texto.contraste(fondo) >= TEXTO, "texto de {t:?}");
            assert!(
                t.secundario.contraste(fondo) >= TEXTO,
                "secundario de {t:?}"
            );
            assert!(t.acento.contraste(fondo) >= ICONO, "acento de {t:?}");
        }
        assert!(t.texto.contraste(t.elevado) >= TEXTO, "elevado de {t:?}");
        assert!(
            t.sobre_acento.contraste(t.acento) >= TEXTO,
            "botón de {t:?}"
        );
    }

    #[test]
    fn un_color_es_solo_almohadilla_y_seis_cifras() {
        assert_eq!(Color::leer("#1A2b3c"), Some(Color([0x1a, 0x2b, 0x3c])));
        for malo in [
            "", "#fff", "1a2b3c", "#1a2b3g", "#+12345", "#1a2b3c;", "red", "url(x)", "#ñññ",
        ] {
            assert_eq!(Color::leer(malo), None, "{malo}");
        }
    }

    #[test]
    fn bastan_tres_colores() {
        let t = Tema::leer(LLUVIA, "archivo").unwrap();
        assert_eq!((t.nombre.as_str(), t.oscuro), ("Lluvia", true));
        assert_eq!(t.acento, color("#ff5fa2"));
        se_lee(&t);
    }

    #[test]
    fn dice_que_falta_o_que_esta_mal() {
        let error = |c: &str| Tema::leer(c, "x").unwrap_err();
        assert!(error("background = \"#000000\"").contains("foreground"));
        assert!(error(&LLUVIA.replace("#ff5fa2", "url(https://ejemplo.net)")).contains("accent"));
        assert!(error(&format!("{LLUVIA}dark_background = 3")).contains("dark_background"));
        assert!(error("esto no es un tema").contains("formato"));
        assert!(error(&"#".repeat(TAMANO_MAXIMO + 1)).contains("grande"));
    }

    #[test]
    fn cualquier_combinacion_termina_siendo_legible() {
        let muestras = [
            "#000000", "#ffffff", "#777777", "#808080", "#ff0000", "#0000ff", "#ffff00", "#2d353b",
        ];
        for fondo in muestras.map(color) {
            for texto in muestras.map(color) {
                for acento in muestras.map(color) {
                    se_lee(&Tema::nuevo("x", fondo, texto, acento));
                }
            }
        }
    }

    #[test]
    fn no_toca_los_colores_que_ya_se_leen() {
        let t = Tema::nuevo("x", color("#1a1b26"), color("#c0caf5"), color("#7aa2f7"));
        assert_eq!((t.texto, t.acento), (color("#c0caf5"), color("#7aa2f7")));
    }

    #[test]
    fn lee_la_respuesta_de_una_ia_con_texto_alrededor() {
        let respuesta = format!("Claro, aquí tienes:\n```toml\n{LLUVIA}```\n¡Que lo disfrutes!");
        assert_eq!(Tema::leer_respuesta(&respuesta).unwrap().nombre, "Lluvia");
        assert!(Tema::leer_respuesta("No puedo ayudarte con eso.").is_err());
    }

    #[test]
    fn lo_guardado_se_vuelve_a_leer_igual() {
        let mut t = Tema::leer(LLUVIA, "x").unwrap();
        t.nombre = "Comillas \" y\\barras".into();
        assert_eq!(Tema::leer(&t.escribir(), "x").unwrap(), t);
    }

    #[test]
    fn los_nombres_se_acortan_y_nunca_quedan_vacios() {
        let nombre = |n: &str| Tema::nuevo(n, NEGRO, BLANCO, BLANCO).nombre;
        assert_eq!(nombre(" \n\t "), "Mi tema");
        assert_eq!(nombre(&"ñ".repeat(100)).chars().count(), NOMBRE_MAXIMO);
    }

    #[test]
    fn el_nombre_de_archivo_no_puede_salir_de_la_carpeta() {
        for (nombre, archivo) in [
            ("Lluvia de neón", "lluvia-de-neon"),
            ("../../Windows", "windows"),
            ("C:\\Temas\\uno", "c-temas-uno"),
            ("CON", "tema-con"),
            ("日本", "tema"),
        ] {
            assert_eq!(nombre_de_archivo(nombre), archivo);
        }
    }
}
