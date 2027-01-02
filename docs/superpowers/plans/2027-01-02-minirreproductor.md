# Minirreproductor: plan de implementación

**Spec:** [docs/adr/0004-minirreproductor.md](../../adr/0004-minirreproductor.md)

## Restricciones

- La ventana solo carga archivos propios y portadas `https://*.mzstatic.com`.
- Solo puede pedir el estado y enviar `Orden`es que `nucleo` admita.
- Sin paso de compilación. Textos en español.

## A vigilar en la revisión

- Abrir el minirreproductor con Anya recién arrancada, sin canción o sin sesión.
- Fijar encima la ventana correcta (no la principal, que comparte proceso).
- Cambiar de tema con el minirreproductor abierto.
- Arrastrar la barra de progreso mientras llegan segundos nuevos.
- Cerrar y reabrir el minirreproductor varias veces; salir con él abierto.

## Tareas (una prueba que falla primero y un commit en cada una)

1. **`nucleo`:** `Orden { Reproducir, Pausar, Siguiente, Anterior, IrA { segundos } }` (JSON `tipo`/`datos`, `snake_case`), `Reproductor::admite(&Orden) -> bool` (`IrA` solo con canción y `0 <= segundos <= duración`) y `Serialize` del estado. En el módulo de Node, `estado(): string` y `orden(json): string | null`.
2. **`puente.js`:** `window.__anyaOrden(orden)` llama a `play`, `pause`, `skipToNextItem`, `skipToPreviousItem` o `seekToTime` del reproductor.
3. **Tema:** `linux/lib/tema.js` con `leerColores(texto) -> { fondo, texto, acento }` desde `colors.toml`, con colores oscuros por defecto.
4. **Vista:** `linux/mini/vista.js` con `vista(estado)` y `reloj(segundos)`, sin tocar el DOM.
5. **Ventana:** `linux/mini/` (HTML, estilos, preload), apertura desde la bandeja y `Ctrl+M`, `Esc` cierra, fijada con `hyprctl` por título, colores que siguen al tema. Comprobar en marcha.
6. **Documentar** en el README y pasar todas las pruebas.
