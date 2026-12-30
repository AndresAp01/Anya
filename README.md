# Anya
Apple Music for Windows and Linux

Abre la web de Apple Music en una ventana propia (Tauri + WebView2). Hace falta una suscripción activa.

```powershell
cargo +stable-x86_64-pc-windows-gnullvm run
```

El título de la ventana muestra la canción que suena.

No hace falta Visual Studio. Si falta el compilador: `rustup toolchain install stable-x86_64-pc-windows-gnullvm --profile minimal`.

## Código

- `nucleo`: el estado del reproductor y sus reglas. No sabe nada de Tauri ni de Apple.
- `app`: la ventana, los permisos y `puente.js`, que traduce los eventos del reproductor de Apple. `precarga.js` quita esperas al poner canciones ([resultados](docs/rapidez.md)).

Al desarrollar, la sesión de Apple se guarda en `.perfil`, que no se sube a Git. Borra esa carpeta para cerrarla.

## Pruebas

```powershell
cargo +stable-x86_64-pc-windows-gnullvm test --workspace
```

```powershell
node --test app/src/puente.test.js app/src/precarga.test.js
```

La elección técnica está en [docs/adr/0001-reproduccion.md](docs/adr/0001-reproduccion.md) y la arquitectura en [docs/adr/0002-arquitectura.md](docs/adr/0002-arquitectura.md).

Tareas abiertas: [docs/pendientes.md](docs/pendientes.md).
