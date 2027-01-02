//! El núcleo de Anya como módulo de Node, para la aplicación de Linux.

use napi_derive::napi;
use nucleo::{Evento, Orden, titulo::titulo};

#[napi]
#[derive(Default)]
pub struct Reproductor(nucleo::Reproductor);

#[napi]
impl Reproductor {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self::default()
    }

    /// Incorpora un `Evento` en JSON. Devuelve el título de la ventana solo si cambió.
    #[napi]
    pub fn aplicar(&mut self, json: String) -> napi::Result<Option<String>> {
        let evento: Evento =
            serde_json::from_str(&json).map_err(|e| napi::Error::from_reason(e.to_string()))?;
        let anterior = titulo(&self.0);
        if !self.0.aplicar(evento) {
            return Ok(None);
        }
        let actual = titulo(&self.0);
        Ok((actual != anterior).then_some(actual))
    }

    /// El estado actual en JSON.
    #[napi]
    pub fn estado(&self) -> napi::Result<String> {
        serde_json::to_string(&self.0).map_err(|e| napi::Error::from_reason(e.to_string()))
    }

    /// Devuelve la `Orden` en JSON si se entiende y tiene sentido ahora.
    #[napi]
    pub fn orden(&self, json: String) -> Option<String> {
        let orden: Orden = serde_json::from_str(&json).ok()?;
        self.0.admite(&orden).then(|| serde_json::to_string(&orden).ok()).flatten()
    }
}
