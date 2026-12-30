# ADR-0001: Cómo reproducir Apple Music

**Estado:** Aceptado para Windows (reproducción confirmada el 2026-12-29)
**Fecha:** 2026-12-29
**Decide:** Patrick

## Contexto

Las canciones completas de Apple Music llevan DRM. La aplicación debe funcionar en Windows 11 y, más adelante, en Linux. Se prefiere Rust.

## Decisión

En Windows, Rust con WebView2, cargando `music.apple.com`. El prototipo usa `wry` y `tao`, las bibliotecas sobre las que se construye Tauri, para medir solo la reproducción.

## Opciones

| Opción | DRM en Windows | DRM en Linux | Coste |
|---|---|---|---|
| Rust + WebView2 (Tauri/wry) | Sí, viene con Edge | WebKitGTK no trae Widevine | Ligera; Linux necesita otro motor |
| Electron de castLabs | Sí, con firma VMP de producción | Sí en x86_64, sin ARM64 | Más pesada; no es Rust |
| CEF desde Rust | Requiere firma VMP | Sin comprobar | La más compleja |

Para acceder al servicio, la web de Apple no exige nada más que la cuenta del usuario. MusicKit JS con interfaz propia requiere un token de desarrollador de Apple. Patrick descartó por ahora pagar esa cuenta (2026-12-29), así que el enfoque debe funcionar solo con la web de Apple.

## Consecuencias

- En Windows no hay que distribuir ni firmar un módulo DRM propio.
- La interfaz es la de Apple hasta que se decida usar MusicKit JS con un token.
- La sonda depende de `MusicKit.getInstance()` en la web de Apple, que puede cambiar sin aviso.
- Linux queda abierto. Conviene separar la lógica de la aplicación del motor web.

## Comprobado en este PC

- WebView2 crea los módulos Widevine y PlayReady dentro de `music.apple.com`.
- La sonda lee el estado del reproductor de Apple.
- El inicio de sesión con una cuenta de Apple funciona.
- Con una cuenta suscrita, una canción de 230 s cargó con su duración completa y pasó de los 95 s, más allá de cualquier fragmento. No se midió hasta el final.

## Referencias (según sus propios README, no verificado aquí)

- [DeetsMusicWindows](https://github.com/deets-137/DeetsMusicWindows): Tauri v2 y WebView2 con reproducción DRM.
- [Scratter](https://github.com/scratterapp/scratter): su versión WebView2 reproduce; Apple rechaza canciones completas en la versión CEF sin firma VMP.
- [Sidra](https://github.com/wimpysworld/sidra): usa el Electron de castLabs para tener Widevine en Linux.
