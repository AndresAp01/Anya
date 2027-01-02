# ADR-0004: Minirreproductor

**Estado:** Aceptado (2027-01-02)
**Fecha:** 2027-01-02
**Parte de:** [ADR-0002](0002-arquitectura.md), que ya preveía una ventana propia, y [ADR-0003](0003-linux.md).

## Qué se quiere

Una ventana pequeña, siempre a la vista, para ver qué suena y controlarlo sin abrir la web de Apple. Con los colores del tema de Omarchy.

## Vías consideradas

| Vía | A favor | En contra | Resultado |
|---|---|---|---|
| Ventana propia de Anya | Flota donde se quiera; la pantalla se puede reutilizar en Windows | Algo más de memoria | **Elegida** |
| Widget de la barra de Omarchy | Muy ligero; toma el tema solo | Solo sirve en Omarchy | Descartada |
| Temas sobre la web de Apple | Cambia toda la aplicación | Aumenta el riesgo para la cuenta | Descartada |

## Qué se ve

Una tarjeta vertical de 360×540, con todo centrado. *Rediseñada el 2027-01-02; la primera versión era una franja de 360×130.*

```text
┌────────────────────────┐
│                      × │
│    ┌──────────────┐    │
│    │   portada    │    │
│    └──────────────┘    │
│         Título         │
│        Artista         │
│         Álbum          │
│  ━━━━━●──────────────  │
│  1:12    ıılıı    3:59 │
│     ⏮    ( ⏯ )    ⏭    │
└────────────────────────┘
```

- **Fondo:** la portada desenfocada y a la deriva, bajo el color del tema.
- **Portada:** crece y respira al sonar, se recoge en pausa, se inclina hacia el ratón y entra por el lado hacia el que se avanza.
- **Textos largos:** se deslizan. Al cambiar de canción entran de abajo arriba.
- **Teclas:** `Espacio` pausa, las flechas saltan 5 s, `Esc` o `Ctrl+M` cierran.
- Botones anterior, reproducir o pausar y siguiente; la barra permite saltar. En una emisión sin duración pone «En directo».
- Se abre desde el icono de la barra («Minirreproductor») o con `Ctrl+M` en la ventana principal. En Hyprland flota y queda fijado encima, sin tocar la configuración.
- Colores de fondo, texto y acento del tema de Omarchy; cambian al cambiar de tema. Fuera de Omarchy, colores oscuros fijos.
- Respeta la preferencia de movimiento reducido.

**Consumo:** sonando, cerca del 17 % de un núcleo; en pausa, 0 % (medido a 200 Hz con una maqueta). Por eso las animaciones continuas avanzan a pocos pasos por segundo. La primera versión del rediseño gastaba el 81 %.

## Extras (2027-01-02)

- **Volumen:** rueda del ratón, flechas arriba y abajo, o la barra de los extras.
- **Flecha de extras** (`M`): aleatorio, repetir, a continuación (`C`), copiar enlace y temporizador (`T`). Quedan plegados para que la tarjeta siga limpia.
- **A continuación:** las 30 canciones siguientes; un clic salta a ella.
- **Temporizador:** 15, 30 o 60 minutos, o al terminar la canción. Sigue contando con el minirreproductor cerrado. «Esta canción» también pausa si se cambia de canción a mano. En una emisora en directo, que no admite pausa, la detiene.
- **Modo compacto** (`K`): franja de 360×112 con portada, título, artista, tres botones y una línea de progreso.

El núcleo gana los eventos `aleatorio`, `repetir` y `cola`, las órdenes `volumen`, `aleatorio`, `repetir` e `ir_a_cola`, y el enlace de la pista. Windows comparte `puente.js` y `nucleo`, así que los recibe, pero no tiene minirreproductor y no se ha probado allí.

## Cómo funciona

- **Estado:** `nucleo` ya guarda canción, portada, estado y segundo. La ventana lo recibe y lo dibuja.
- **Órdenes:** `nucleo` gana `Orden` (reproducir, pausar, siguiente, anterior, ir a un segundo), como en el contrato de ADR-0002. `puente.js` la traduce a las funciones del reproductor de Apple. Es un cambio en un archivo que Windows también usa; allí nada llama a las órdenes todavía.
- **Seguridad:** la ventana solo carga archivos propios y las portadas de `mzstatic.com`. Solo puede pedir el estado y enviar órdenes del contrato.
- **Sin compilación:** HTML y JavaScript, como el resto de `linux/`. ADR-0002 decía TypeScript; para una sola pantalla no compensa añadir un paso.

## Riesgo

No modifica la web de Apple ni usa el token por su cuenta. Las órdenes llaman al mismo reproductor que los botones de la página.
