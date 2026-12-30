//! Decide si lo que suena es la canción completa o solo un fragmento.

use serde::Deserialize;

/// Los fragmentos de Apple Music duran 30 o 90 segundos.
const FIN_DE_FRAGMENTO: f64 = 95.0;
const MARGEN: f64 = 5.0;

#[derive(Debug, Deserialize)]
#[serde(tag = "tipo", rename_all = "lowercase")]
pub enum Mensaje {
    Drm { widevine: bool, playready: bool },
    Error { codigo: String },
    Estado(Estado),
}

/// Tiempos en segundos. `duracion` es la del audio cargado; `catalogo`, la de la canción.
#[derive(Debug, Deserialize)]
pub struct Estado {
    pub autorizado: bool,
    pub titulo: Option<String>,
    pub posicion: f64,
    pub duracion: f64,
    pub catalogo: f64,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Veredicto {
    SinSesion,
    Esperando,
    Fragmento,
    Escuchando,
    Completa,
}

impl Estado {
    pub fn veredicto(&self) -> Veredicto {
        if self.duracion <= 0.0 || self.catalogo <= 0.0 || self.posicion <= 0.0 {
            return if self.autorizado { Veredicto::Esperando } else { Veredicto::SinSesion };
        }
        if self.duracion < self.catalogo - MARGEN {
            return Veredicto::Fragmento;
        }
        if self.posicion >= FIN_DE_FRAGMENTO.min(self.catalogo - MARGEN) {
            Veredicto::Completa
        } else {
            Veredicto::Escuchando
        }
    }
}

impl Veredicto {
    pub fn texto(self) -> &'static str {
        match self {
            Self::SinSesion => "inicia sesión en Apple Music",
            Self::Esperando => "sesión iniciada, reproduce una canción",
            Self::Fragmento => "solo suena un fragmento",
            Self::Escuchando => "duración completa, sigue escuchando",
            Self::Completa => "¡canción completa! Funciona",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn estado(posicion: f64, duracion: f64, catalogo: f64) -> Estado {
        Estado { autorizado: true, titulo: None, posicion, duracion, catalogo }
    }

    #[test]
    fn distingue_fragmento_de_cancion() {
        assert_eq!(estado(20.0, 30.0, 200.0).veredicto(), Veredicto::Fragmento);
        assert_eq!(estado(89.0, 90.0, 200.0).veredicto(), Veredicto::Fragmento);
        assert_eq!(estado(20.0, 200.0, 200.0).veredicto(), Veredicto::Escuchando);
        assert_eq!(estado(96.0, 200.0, 200.0).veredicto(), Veredicto::Completa);
    }

    #[test]
    fn cancion_corta_cuenta_al_llegar_al_final() {
        assert_eq!(estado(50.0, 60.0, 60.0).veredicto(), Veredicto::Escuchando);
        assert_eq!(estado(56.0, 60.0, 60.0).veredicto(), Veredicto::Completa);
    }

    #[test]
    fn sin_musica_depende_de_la_sesion() {
        let mut e = estado(0.0, 0.0, 0.0);
        assert_eq!(e.veredicto(), Veredicto::Esperando);
        e.autorizado = false;
        assert_eq!(e.veredicto(), Veredicto::SinSesion);
    }

    #[test]
    fn lee_los_mensajes_de_la_sonda() {
        let m = r#"{"tipo":"estado","autorizado":true,"titulo":null,"posicion":1,"duracion":2,"catalogo":3}"#;
        assert!(matches!(serde_json::from_str(m), Ok(Mensaje::Estado(_))));
        let m = r#"{"tipo":"drm","widevine":true,"playready":false}"#;
        assert!(matches!(serde_json::from_str(m), Ok(Mensaje::Drm { widevine: true, .. })));
    }
}
