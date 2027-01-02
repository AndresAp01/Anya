# ADR-0006: Temas

**Estado:** Aceptado (Patrick, 2026-12-30), solo colores.
**Fecha:** 2026-12-30
**Decide:** Patrick
**Parte de:** [ADR-0002](0002-arquitectura.md), vía A: la web de Apple con funciones de Anya alrededor.

## Contexto

Patrick quiere temas como los de [Omarchy](https://github.com/basecamp/omarchy): elegir uno incluido, personalizarlo, añadir otros o pedirle uno a una IA. Los temas pueden venir de desconocidos, y la ventana principal tiene la sesión de Apple abierta.

## Decisión

Un tema es una lista de colores, no CSS. Anya lee el archivo, comprueba que cada color sea `#rrggbb`, corrige el contraste y escribe ella misma el CSS.

| | Solo colores | CSS libre |
|---|---|---|
| Un tema ajeno | No puede hacer nada más que cambiar colores | Puede ocultar partes, imitar pantallas o cargar imágenes de fuera |
| Si Apple cambia su web | Se corrige una vez, en `hoja.rs` | Se rompe cada tema por separado |
| Hacer uno con IA | Tres colores | Hay que conocer la web de Apple |
| Libertad | Menos | Toda |

Se usan los nombres de `colors.toml` de Omarchy, así que sus temas sirven sin cambios. La IA es la que tenga el usuario: Anya le da las instrucciones y lee la respuesta. No hace falta clave ni servicio de pago.

## Cómo se aplica

- La web de Apple define sus colores en variables CSS. `tema.js` añade una sola hoja de estilos que las cambia.
- La ventana se pone en claro u oscuro según el fondo del tema.
- En los álbumes se usa el color del tema en lugar del color de la portada.
- La web de Apple solo puede abrir la ventana de temas y avisar de que el tema no encaja. No puede leer, elegir ni guardar temas.

## Consecuencias

- Si Apple cambia los nombres de sus variables principales, Anya quita el tema y lo explica. Un cambio más pequeño puede dejar alguna parte con el color de Apple.
- Cambiar la apariencia de la web aumenta el riesgo con Apple, como ya decía el ADR-0002.
- El fondo con imagen y el tipo de letra quedan para después.
- Por ahora solo están en Windows. En Linux ([ADR-0003](0003-linux.md)), `tema.rs` ya está en el núcleo compartido, pero faltan la ventana de temas y aplicar el CSS desde Electron.
