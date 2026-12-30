//! Qué temas hay y cuál está elegido. Los incluidos vienen de Omarchy; los del usuario son
//! archivos `.toml` en su carpeta de temas.

use std::{
    fs, io,
    path::{Path, PathBuf},
};

use nucleo::tema::{Color, Tema, nombre_de_archivo};
use serde::Serialize;

pub const ORIGINAL: &str = "original";
const PROPIO: &str = "propio:";
pub const INSTRUCCIONES: &str = include_str!("instrucciones.md");

macro_rules! incluidos {
    ($($id:literal $nombre:literal),* $(,)?) => {
        &[$(($id, $nombre, include_str!(concat!("../temas/", $id, ".toml")))),*]
    };
}
/// Identificador, nombre y archivo.
const INCLUIDOS: &[(&str, &str, &str)] = incluidos![
    "tokyo-night" "Tokyo Night",
    "catppuccin" "Catppuccin",
    "gruvbox" "Gruvbox",
    "nord" "Nord",
    "everforest" "Everforest",
    "kanagawa" "Kanagawa",
    "matte-black" "Matte Black",
    "rose-pine" "Rosé Pine",
    "catppuccin-latte" "Catppuccin Latte",
];

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Entrada {
    pub id: String,
    #[serde(flatten)]
    pub tema: Tema,
}

/// Un archivo de la carpeta que no se puede usar, y por qué.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Descartado {
    pub archivo: String,
    pub motivo: String,
}

pub struct Catalogo {
    pub carpeta: PathBuf,
    ajustes: PathBuf,
}

impl Catalogo {
    /// Prepara la carpeta de temas. Las instrucciones van en `AGENTS.md`, que es donde las
    /// buscan los agentes de IA que trabajan con archivos.
    pub fn abrir(datos: &Path) -> io::Result<Self> {
        let carpeta = datos.join("temas");
        fs::create_dir_all(&carpeta)?;
        let guia = carpeta.join("AGENTS.md");
        if !guia.exists() {
            fs::write(
                guia,
                format!(
                    "{INSTRUCCIONES}\nGuarda cada tema en esta carpeta, en un archivo con nombre \
                     corto terminado en `.toml`. Anya lo muestra al guardarlo.\n"
                ),
            )?;
        }
        Ok(Self {
            carpeta,
            ajustes: datos.join("ajustes.toml"),
        })
    }

    /// `None` si el usuario aún no ha pasado por la ventana de temas.
    pub fn elegido(&self) -> Option<String> {
        let ajustes: toml::Table = fs::read_to_string(&self.ajustes).ok()?.parse().ok()?;
        ajustes.get("tema")?.as_str().map(Into::into)
    }

    pub fn elegir(&self, id: &str) -> io::Result<()> {
        let mut ajustes = toml::Table::new();
        ajustes.insert("tema".into(), id.into());
        fs::write(&self.ajustes, ajustes.to_string())
    }

    pub fn listar(&self) -> (Vec<Entrada>, Vec<Descartado>) {
        let mut temas = vec![Entrada {
            id: ORIGINAL.into(),
            tema: original(),
        }];
        temas.extend(INCLUIDOS.iter().map(|(id, nombre, archivo)| Entrada {
            id: (*id).into(),
            tema: Tema::leer(archivo, nombre).expect("los temas incluidos son válidos"),
        }));

        let mut archivos: Vec<PathBuf> = fs::read_dir(&self.carpeta)
            .into_iter()
            .flatten()
            .filter_map(|entrada| Some(entrada.ok()?.path()))
            .filter(|ruta| ruta.extension().is_some_and(|e| e == "toml") && ruta.is_file())
            .collect();
        archivos.sort();
        let mut descartados = Vec::new();
        for ruta in archivos {
            let archivo = ruta
                .file_stem()
                .unwrap_or_default()
                .to_string_lossy()
                .into_owned();
            match leer_archivo(&ruta, &archivo) {
                Ok(tema) => temas.push(Entrada {
                    id: format!("{PROPIO}{archivo}"),
                    tema,
                }),
                Err(motivo) => descartados.push(Descartado { archivo, motivo }),
            }
        }
        (temas, descartados)
    }

    /// Solo encuentra temas de la lista, así que un `id` no puede señalar otro archivo.
    pub fn buscar(&self, id: &str) -> Option<Entrada> {
        self.listar().0.into_iter().find(|e| e.id == id)
    }

    /// Guarda un tema del usuario y devuelve su `id`. Si `editado` es un tema suyo con el mismo
    /// nombre, lo actualiza; si no, crea otro sin pisar los que ya están.
    pub fn guardar(&self, mut tema: Tema, editado: Option<&str>) -> io::Result<String> {
        if let Some(anterior) = editado.and_then(|id| self.buscar(id))
            && let Some(archivo) = anterior.id.strip_prefix(PROPIO)
            && anterior.tema.nombre == tema.nombre
        {
            fs::write(self.ruta(archivo), tema.escribir())?;
            return Ok(anterior.id);
        }
        let base = nombre_de_archivo(&tema.nombre);
        let nombre = tema.nombre.clone();
        let mut archivo = base.clone();
        let mut n = 2;
        while self.ruta(&archivo).exists() {
            archivo = format!("{base}-{n}");
            tema.nombre = format!("{nombre} {n}");
            n += 1;
        }
        fs::write(self.ruta(&archivo), tema.escribir())?;
        Ok(format!("{PROPIO}{archivo}"))
    }

    fn ruta(&self, archivo: &str) -> PathBuf {
        self.carpeta.join(format!("{archivo}.toml"))
    }
}

/// Los colores de la web de Apple, solo para dibujar su tarjeta y la ventana de temas.
fn original() -> Tema {
    Tema::nuevo(
        "Original de Apple",
        Color([0x1f; 3]),
        Color([0xf2; 3]),
        Color([0x5a, 0xc8, 0xf5]),
    )
}

fn leer_archivo(ruta: &Path, nombre: &str) -> Result<Tema, String> {
    use io::Read;
    // Con límite: el archivo puede ser cualquier cosa que alguien haya puesto en la carpeta.
    let mut contenido = String::new();
    fs::File::open(ruta)
        .and_then(|archivo| archivo.take(128 * 1024).read_to_string(&mut contenido))
        .map_err(|_| "no se puede leer".to_string())?;
    Tema::leer(&contenido, nombre)
}

#[cfg(test)]
mod tests {
    use super::*;

    const LLUVIA: &str = "background = \"#10141f\"\nforeground = \"#cfd8ea\"\naccent = \"#ff5fa2\"";

    struct Datos(PathBuf);
    impl Datos {
        fn nuevos(nombre: &str) -> (Self, Catalogo) {
            let ruta = std::env::temp_dir().join(format!("anya-{nombre}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&ruta);
            let catalogo = Catalogo::abrir(&ruta).unwrap();
            (Self(ruta), catalogo)
        }
    }
    impl Drop for Datos {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    fn lluvia(nombre: &str) -> Tema {
        Tema::leer(LLUVIA, nombre).unwrap()
    }

    #[test]
    fn trae_el_original_y_nueve_temas() {
        let (_datos, c) = Datos::nuevos("incluidos");
        let (temas, descartados) = c.listar();
        assert_eq!((temas.len(), descartados.len()), (10, 0));
        assert_eq!(temas[0].id, ORIGINAL);
        assert!(!c.buscar("rose-pine").unwrap().tema.oscuro);
    }

    #[test]
    fn las_instrucciones_para_la_ia_traen_un_tema_valido() {
        assert_eq!(
            Tema::leer_respuesta(INSTRUCCIONES).unwrap().nombre,
            "Nombre corto"
        );
    }

    #[test]
    fn recuerda_el_elegido() {
        let (_datos, c) = Datos::nuevos("elegido");
        assert_eq!(c.elegido(), None);
        c.elegir("nord").unwrap();
        assert_eq!(c.elegido().as_deref(), Some("nord"));
    }

    #[test]
    fn lee_los_del_usuario_y_explica_los_que_no_sirven() {
        let (_datos, c) = Datos::nuevos("usuario");
        fs::write(c.carpeta.join("lluvia.toml"), LLUVIA).unwrap();
        fs::write(c.carpeta.join("roto.toml"), "background = \"url(x)\"").unwrap();
        let (temas, descartados) = c.listar();
        assert_eq!(temas.last().unwrap().id, "propio:lluvia");
        assert_eq!(descartados[0].archivo, "roto");
        assert!(descartados[0].motivo.contains("background"));
        assert_eq!(c.buscar("propio:../ajustes"), None);
    }

    #[test]
    fn guardar_no_pisa_otro_tema() {
        let (_datos, c) = Datos::nuevos("guardar");
        assert_eq!(
            c.guardar(lluvia("Mi lluvia"), Some("nord")).unwrap(),
            "propio:mi-lluvia"
        );
        let segundo = c.guardar(lluvia("Mi lluvia"), None).unwrap();
        assert_eq!(segundo, "propio:mi-lluvia-2");
        assert_eq!(c.buscar(&segundo).unwrap().tema.nombre, "Mi lluvia 2");
    }

    #[test]
    fn guardar_actualiza_el_tema_que_se_edita() {
        let (_datos, c) = Datos::nuevos("editar");
        let id = c.guardar(lluvia("Mi lluvia"), None).unwrap();
        let cambiado = Tema::nuevo("Mi lluvia", Color([0; 3]), Color([255; 3]), Color([255; 3]));
        assert_eq!(c.guardar(cambiado.clone(), Some(&id)).unwrap(), id);
        assert_eq!(c.buscar(&id).unwrap().tema, cambiado);
        assert_eq!(c.listar().0.len(), 11);
    }
}
