//! Texto de la barra de la ventana.

use crate::Reproductor;

pub fn titulo(r: &Reproductor) -> String {
    if let Some(codigo) = &r.error {
        format!("Anya: error de reproducción {codigo}")
    } else if r.sesion_iniciada == Some(false) {
        "Anya: inicia sesión en Apple Music".into()
    } else if let Some(pista) = &r.pista {
        format!("{} · {}", pista.titulo, pista.artista)
    } else {
        "Anya".into()
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Evento;

    #[test]
    fn muestra_lo_mas_importante_en_cada_momento() {
        let mut r = Reproductor::default();
        assert_eq!(titulo(&r), "Anya");
        r.aplicar(Evento::Sesion { iniciada: false });
        assert_eq!(titulo(&r), "Anya: inicia sesión en Apple Music");
        r.aplicar(Evento::Sesion { iniciada: true });
        assert_eq!(titulo(&r), "Anya");
        r.aplicar(Evento::Pista(Some(crate::Pista {
            titulo: "Uno".into(),
            artista: "Artista".into(),
            album: "Álbum".into(),
            portada: None,
            duracion: 200.0,
            url: None,
        })));
        assert_eq!(titulo(&r), "Uno · Artista");
        r.aplicar(Evento::Error { codigo: "X".into() });
        assert_eq!(titulo(&r), "Anya: error de reproducción X");
    }
}
