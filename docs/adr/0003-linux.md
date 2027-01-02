# ADR-0003: Anya en Linux

**Estado:** Aceptado (2027-01-02)
**Fecha:** 2027-01-02
**Parte de:** [ADR-0002](0002-arquitectura.md), que pide revisar la arquitectura al empezar con Linux.

## Qué se quiere

Anya en Linux, primero en Omarchy (Hyprland, Wayland), rápida y fluida, sin costo y sin aumentar el riesgo para la cuenta de Apple.

## Decisión

Electron de castLabs (`v45.5.0+wvcus`) con la web de Apple (vía A). Windows sigue con Tauri y no cambia.

Para que se sienta rápida, Anya no se cierra al cerrar la ventana: sigue en segundo plano y conserva la pantalla ya construida.

## Medido el 2027-01-02

En un PC con RTX 3060 y monitor a 200 Hz, sin sesión en las pruebas de carga y scroll.

| | Electron | QtWebEngine |
|---|---|---|
| Chromium | 156 | 140 |
| Carga con caché, mediana de 5 | 0,36 s | 1,03 s |
| Tiempo bloqueado en el primer scroll de 6 s en Novedades | 4,2 s | 5,7 s |

- Una página simple va a 200 fps en Electron: la gráfica no es el problema.
- En Electron, el bloqueo baja a 0 s en la tercera pasada y a 0,5 s al ir a Radio y volver.
- El bloqueo se repite en cada arranque, aunque el perfil conserva la caché en disco.
- Con la sesión iniciada, las canciones sonaron en Electron muy por encima de los 30 s de un fragmento.
- QtWebEngine solo se probó hasta generar la petición de licencia.

## Vías consideradas

| Vía | A favor | En contra | Resultado |
|---|---|---|---|
| Electron de castLabs | DRM incluido, la más rápida | Unos 270 MB; no es Rust | **Elegida** |
| QtWebEngine | Usa el Qt del sistema | Más lenta; Widevine aparte | Descartada |
| WebKitGTK (Tauri) | La misma base que Windows | Sin Widevine | Descartada |
| Interfaz propia sobre la web oculta (vía B) | La más fluida; caché propia | Apple puede cortarla o cerrar la cuenta | Descartada por el riesgo |
| Interfaz propia con la API oficial (vía C) | Fluida y documentada | 99 USD al año | Descartada por el costo |

## Primera versión

1. **Ventana** con `music.apple.com`. Solo navega por dominios de Apple; el resto se abre en el navegador. Título con la canción que suena.
2. **Se reutilizan `puente.js` y `precarga.js` sin cambios.** El código de Electron les da lo que hoy les da Tauri.
3. **`nucleo` se reutiliza**, compilado como módulo de Node (napi-rs). Las reglas no se copian a JavaScript.
4. **Segundo plano:** cerrar la ventana la oculta y la música sigue. Abrir Anya otra vez muestra la misma ventana. Hay una opción para salir de verdad.
5. **Arranque con la sesión**, oculta. Se activa solo si el usuario lo pide.
6. **Calentamiento** de la página de inicio al arrancar oculta. Reduce los tirones en las pruebas, aunque no siempre ([resultados](../rapidez.md)); el resto de secciones no se calienta.

La sesión de Apple se guarda en los datos del usuario; al desarrollar, en `.perfil`. Anya no lee ni copia la contraseña ni los tokens.

## Fuera de esta versión

Minirreproductor, notificaciones, Discord, Last.fm, instalador y actualizaciones, ARM64.

## Límites conocidos

- Las secciones que no se hayan visitado pueden dar tirones la primera vez.
- Ocupa memoria mientras está en segundo plano.
- Según [Sidra](https://github.com/wimpysworld/sidra/wiki), la web de Apple no ofrece audio sin pérdida en Linux.
- Los términos de Apple no permiten claramente envolver su web (ver ADR-0002).
