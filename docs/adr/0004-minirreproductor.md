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

```text
┌──────────────────────────────────┐
│ ┌───────┐  Título                │
│ │portada│  Artista               │
│ └───────┘  ⏮   ⏯   ⏭           │
│  1:12 ━━━━━●──────────────  3:59 │
└──────────────────────────────────┘
```

- Botones: anterior, reproducir o pausar, siguiente. La barra permite saltar a un punto.
- Sin canción: «Nada sonando». Sin sesión: «Inicia sesión en Anya».
- Se abre y se cierra desde el icono de la barra («Minirreproductor») o con `Ctrl+M` en la ventana principal. `Esc` lo cierra.
- Se puede arrastrar. En Hyprland flota y queda fijado encima (comprobado el 2027-01-02, sin tocar la configuración).
- Colores de fondo, texto y acento del tema de Omarchy; cambian al cambiar de tema. Fuera de Omarchy, colores oscuros fijos.

Sin volumen, aleatorio ni cola en esta versión.

## Cómo funciona

- **Estado:** `nucleo` ya guarda canción, portada, estado y segundo. La ventana lo recibe y lo dibuja.
- **Órdenes:** `nucleo` gana `Orden` (reproducir, pausar, siguiente, anterior, ir a un segundo), como en el contrato de ADR-0002. `puente.js` la traduce a las funciones del reproductor de Apple. Es un cambio en un archivo que Windows también usa; allí nada llama a las órdenes todavía.
- **Seguridad:** la ventana solo carga archivos propios y las portadas de `mzstatic.com`. Solo puede pedir el estado y enviar órdenes del contrato.
- **Sin compilación:** HTML y JavaScript, como el resto de `linux/`. ADR-0002 decía TypeScript; para una sola pantalla no compensa añadir un paso.

## Riesgo

No modifica la web de Apple ni usa el token por su cuenta. Las órdenes llaman al mismo reproductor que los botones de la página.
