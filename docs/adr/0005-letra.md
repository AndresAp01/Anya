# ADR-0005: Letra de las canciones

**Estado:** Aceptada
**Fecha:** 2027-01-02
**Parte de:** [ADR-0004](0004-minirreproductor.md).

## Qué se quiere

Ver la letra de lo que suena, sincronizada, en el minirreproductor, sin que las canciones tarden más en cargar.

## Vías consideradas

| Vía | A favor | En contra | Resultado |
|---|---|---|---|
| [LRCLIB](https://lrclib.net) | Gratis, sin clave, no toca la cuenta de Apple | Un tercero recibe el nombre de las canciones; faltan algunas; no publica licencia de las letras | **Elegida** |
| La letra que muestra la web de Apple | La de Apple | Lee la página con la sesión; sin comprobar; frágil | Descartada |
| Pedirla a la API de Apple | Completa | Peticiones propias con la sesión (ver ADR-0002) | Descartada |

## Cómo funciona

- Un botón del minirreproductor (o `L`) cambia entre portada y letra.
- La línea que suena queda centrada, grande, con brillo y las letras ondeando; un clic en una línea salta ahí.
- **Solo se consulta con la letra abierta.** Se envían título, artista, álbum y duración. No se envía nada de la cuenta.
- La consulta la hace el proceso principal, aparte del reproductor: el audio no la espera. Caduca a los 8 s.
- Lo encontrado se guarda en memoria hasta salir. No se guarda en disco.
- Si no hay coincidencia exacta, se busca por título y artista y se elige una con duración parecida (±3 s).

**Consumo:** con la línea ondeando, cerca del 14 % de un núcleo (medido a 200 Hz con una maqueta). Las letras se mueven como capas ya dibujadas; cambiándoles además el color subía al 33 %.
