//! Estado y reglas del reproductor. No conoce Tauri, WebView2 ni la web de Apple.

pub mod tema;
pub mod titulo;

use serde::{Deserialize, Serialize};

/// Lo que el motor web cuenta al núcleo.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(tag = "tipo", content = "datos", rename_all = "lowercase")]
pub enum Evento {
    Sesion { iniciada: bool },
    Pista(Option<Pista>),
    Estado(EstadoReproduccion),
    Posicion { segundos: f64 },
    Volumen(f32),
    Aleatorio(bool),
    Repetir(Repetir),
    /// Lo que viene después de la canción que suena.
    Cola(Vec<EnCola>),
    Error { codigo: String },
}

#[derive(Debug, Clone, PartialEq, Deserialize, Serialize)]
pub struct Pista {
    pub titulo: String,
    pub artista: String,
    pub album: String,
    /// Dirección de la imagen, con `{w}` y `{h}` donde va el tamaño.
    pub portada: Option<String>,
    /// En segundos.
    pub duracion: f64,
    /// Su página en Apple Music, si la tiene.
    #[serde(default)]
    pub url: Option<String>,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum EstadoReproduccion {
    #[default]
    Detenido,
    Cargando,
    Sonando,
    Pausado,
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Repetir {
    #[default]
    No,
    Una,
    Todo,
}

#[derive(Debug, Clone, PartialEq, Deserialize, Serialize)]
pub struct EnCola {
    /// Su lugar en la cola del reproductor.
    pub indice: u32,
    pub titulo: String,
    pub artista: String,
}

/// Lo que Anya pide al motor web.
#[derive(Debug, Clone, Copy, PartialEq, Deserialize, Serialize)]
#[serde(tag = "tipo", content = "datos", rename_all = "snake_case")]
pub enum Orden {
    Reproducir,
    Pausar,
    Siguiente,
    Anterior,
    IrA { segundos: f64 },
    /// De 0 a 1.
    Volumen { nivel: f32 },
    Aleatorio { activo: bool },
    Repetir { modo: Repetir },
    IrACola { indice: u32 },
}

/// Lo último que se sabe del reproductor.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Reproductor {
    /// `None` hasta que la web lo dice.
    pub sesion_iniciada: Option<bool>,
    pub pista: Option<Pista>,
    pub estado: EstadoReproduccion,
    pub posicion: f64,
    pub volumen: Option<f32>,
    pub aleatorio: bool,
    pub repetir: Repetir,
    pub cola: Vec<EnCola>,
    pub error: Option<String>,
}

impl Reproductor {
    /// Indica si una orden tiene sentido ahora: solo se salta dentro de la canción.
    pub fn admite(&self, orden: &Orden) -> bool {
        match orden {
            Orden::IrA { segundos } => {
                self.pista.as_ref().is_some_and(|p| (0.0..=p.duracion).contains(segundos))
            }
            Orden::IrACola { indice } => self.cola.iter().any(|c| c.indice == *indice),
            Orden::Volumen { nivel } => (0.0..=1.0).contains(nivel),
            _ => true,
        }
    }

    /// Incorpora un evento e indica si algo cambió.
    pub fn aplicar(&mut self, evento: Evento) -> bool {
        let anterior = self.clone();
        match evento {
            Evento::Sesion { iniciada } => self.sesion_iniciada = Some(iniciada),
            Evento::Pista(pista) if pista != self.pista => {
                self.pista = pista;
                self.posicion = 0.0;
                self.error = None;
            }
            Evento::Estado(estado) => {
                self.estado = estado;
                if estado == EstadoReproduccion::Sonando {
                    self.error = None;
                }
            }
            Evento::Posicion { segundos } if segundos.is_finite() && segundos >= 0.0 => {
                self.posicion = segundos;
            }
            Evento::Volumen(volumen) if (0.0..=1.0).contains(&volumen) => {
                self.volumen = Some(volumen);
            }
            Evento::Error { codigo } => self.error = Some(codigo),
            Evento::Aleatorio(activo) => self.aleatorio = activo,
            Evento::Repetir(modo) => self.repetir = modo,
            Evento::Cola(cola) => self.cola = cola,
            // La misma pista otra vez, o números que no pueden ser.
            Evento::Pista(_) | Evento::Posicion { .. } | Evento::Volumen(_) => {}
        }
        *self != anterior
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pista(titulo: &str) -> Pista {
        Pista {
            titulo: titulo.into(),
            artista: "Artista".into(),
            album: "Álbum".into(),
            portada: None,
            duracion: 200.0,
            url: None,
        }
    }

    #[test]
    fn avisa_solo_cuando_algo_cambia() {
        let mut r = Reproductor::default();
        assert!(r.aplicar(Evento::Estado(EstadoReproduccion::Sonando)));
        assert!(!r.aplicar(Evento::Estado(EstadoReproduccion::Sonando)));
        assert_eq!(r.estado, EstadoReproduccion::Sonando);
    }

    #[test]
    fn otra_pista_empieza_desde_cero_y_borra_el_error() {
        let mut r = Reproductor::default();
        r.aplicar(Evento::Pista(Some(pista("Uno"))));
        r.aplicar(Evento::Posicion { segundos: 50.0 });
        r.aplicar(Evento::Error { codigo: "X".into() });
        assert!(r.aplicar(Evento::Pista(Some(pista("Dos")))));
        assert_eq!((r.posicion, r.error), (0.0, None));
    }

    #[test]
    fn volver_a_sonar_borra_el_error() {
        let mut r = Reproductor::default();
        r.aplicar(Evento::Error { codigo: "X".into() });
        r.aplicar(Evento::Estado(EstadoReproduccion::Sonando));
        assert_eq!(r.error, None);
    }

    #[test]
    fn repetir_la_misma_pista_conserva_la_posicion() {
        let mut r = Reproductor::default();
        r.aplicar(Evento::Pista(Some(pista("Uno"))));
        r.aplicar(Evento::Posicion { segundos: 50.0 });
        assert!(!r.aplicar(Evento::Pista(Some(pista("Uno")))));
        assert_eq!(r.posicion, 50.0);
    }

    #[test]
    fn descarta_numeros_imposibles() {
        let mut r = Reproductor::default();
        for segundos in [-1.0, f64::NAN, f64::INFINITY] {
            assert!(!r.aplicar(Evento::Posicion { segundos }));
        }
        for volumen in [-0.1, 1.1, f32::NAN] {
            assert!(!r.aplicar(Evento::Volumen(volumen)));
        }
        assert!(r.aplicar(Evento::Volumen(0.5)));
        assert_eq!((r.posicion, r.volumen), (0.0, Some(0.5)));
    }

    #[test]
    fn lee_las_ordenes() {
        let leer = |m: &str| serde_json::from_str::<Orden>(m);
        assert_eq!(leer(r#"{"tipo":"pausar"}"#).unwrap(), Orden::Pausar);
        assert_eq!(
            leer(r#"{"tipo":"ir_a","datos":{"segundos":12}}"#).unwrap(),
            Orden::IrA { segundos: 12.0 }
        );
        assert!(leer(r#"{"tipo":"abrir_archivo"}"#).is_err());
    }

    #[test]
    fn solo_salta_dentro_de_la_cancion() {
        let mut r = Reproductor::default();
        assert!(r.admite(&Orden::Siguiente));
        assert!(!r.admite(&Orden::IrA { segundos: 5.0 }));
        r.aplicar(Evento::Pista(Some(pista("Uno"))));
        assert!(r.admite(&Orden::IrA { segundos: 200.0 }));
        for segundos in [-1.0, 201.0, f64::NAN] {
            assert!(!r.admite(&Orden::IrA { segundos }));
        }
    }

    #[test]
    fn el_volumen_va_de_cero_a_uno() {
        let r = Reproductor::default();
        assert!(r.admite(&Orden::Volumen { nivel: 0.0 }));
        assert!(r.admite(&Orden::Volumen { nivel: 1.0 }));
        for nivel in [-0.1, 1.1, f32::NAN] {
            assert!(!r.admite(&Orden::Volumen { nivel }));
        }
    }

    #[test]
    fn guarda_si_esta_en_aleatorio() {
        let mut r = Reproductor::default();
        assert!(r.aplicar(Evento::Aleatorio(true)));
        assert!(!r.aplicar(Evento::Aleatorio(true)));
        assert!(r.aleatorio);
        let leer = serde_json::from_str::<Orden>(r#"{"tipo":"aleatorio","datos":{"activo":false}}"#);
        assert_eq!(leer.unwrap(), Orden::Aleatorio { activo: false });
    }

    #[test]
    fn guarda_como_repite() {
        let mut r = Reproductor::default();
        let leer = |m: &str| serde_json::from_str::<Evento>(m).unwrap();
        assert!(r.aplicar(leer(r#"{"tipo":"repetir","datos":"una"}"#)));
        assert_eq!(r.repetir, Repetir::Una);
        let orden = serde_json::from_str::<Orden>(r#"{"tipo":"repetir","datos":{"modo":"todo"}}"#);
        assert_eq!(orden.unwrap(), Orden::Repetir { modo: Repetir::Todo });
    }

    #[test]
    fn solo_salta_a_lo_que_esta_en_la_cola() {
        let mut r = Reproductor::default();
        assert!(!r.admite(&Orden::IrACola { indice: 2 }));
        let evento = serde_json::from_str::<Evento>(
            r#"{"tipo":"cola","datos":[{"indice":2,"titulo":"Dos","artista":"A"}]}"#,
        );
        assert!(r.aplicar(evento.unwrap()));
        assert!(r.admite(&Orden::IrACola { indice: 2 }));
        assert!(!r.admite(&Orden::IrACola { indice: 3 }));
        let orden = serde_json::from_str::<Orden>(r#"{"tipo":"ir_a_cola","datos":{"indice":2}}"#);
        assert_eq!(orden.unwrap(), Orden::IrACola { indice: 2 });
    }

    #[test]
    fn lee_los_mensajes_del_puente() {
        let leer = |m: &str| serde_json::from_str::<Evento>(m);
        assert_eq!(
            leer(r#"{"tipo":"sesion","datos":{"iniciada":true}}"#).unwrap(),
            Evento::Sesion { iniciada: true }
        );
        assert_eq!(leer(r#"{"tipo":"pista","datos":null}"#).unwrap(), Evento::Pista(None));
        assert_eq!(
            leer(r#"{"tipo":"pista","datos":{"titulo":"Uno","artista":"Artista","album":"Álbum","portada":null,"duracion":200}}"#).unwrap(),
            Evento::Pista(Some(pista("Uno")))
        );
        assert_eq!(
            leer(r#"{"tipo":"estado","datos":"pausado"}"#).unwrap(),
            Evento::Estado(EstadoReproduccion::Pausado)
        );
        assert!(leer(r#"{"tipo":"abrir_archivo","datos":"C:/"}"#).is_err());
    }
}
