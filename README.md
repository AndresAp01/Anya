# Anya
Apple Music for Windows and Linux

## Prototipo de reproducción

Abre la web de Apple Music en una ventana propia (Rust + WebView2) y comprueba si suena la canción completa o solo un fragmento.

```powershell
cargo +stable-x86_64-pc-windows-gnullvm run
```

1. Inicia sesión con tu cuenta de Apple en la ventana. Hace falta una suscripción activa.
2. Reproduce una canción de más de 95 segundos y déjala sonar.
3. El título de la ventana da el resultado: "¡canción completa! Funciona" o "solo suena un fragmento".

El resultado también queda en `prueba.log`. La sesión se guarda en `.perfil`; borra esa carpeta para cerrarla. Ninguno de los dos se sube a Git.

No hace falta Visual Studio. Si falta el compilador: `rustup toolchain install stable-x86_64-pc-windows-gnullvm --profile minimal`.

La elección técnica está en [docs/adr/0001-reproduccion.md](docs/adr/0001-reproduccion.md) y la arquitectura propuesta en [docs/adr/0002-arquitectura.md](docs/adr/0002-arquitectura.md).

Tareas abiertas: [docs/pendientes.md](docs/pendientes.md).
