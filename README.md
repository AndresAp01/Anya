# Anya
Apple Music for Windows and Linux

Abre la web de Apple Music en una ventana propia (Tauri + WebView2). Hace falta una suscripción activa.

```powershell
cargo +stable-x86_64-pc-windows-gnullvm run
```

El título de la ventana muestra la canción que suena.

No hace falta Visual Studio. Si falta el compilador: `rustup toolchain install stable-x86_64-pc-windows-gnullvm --profile minimal`.

## Temas

`Ctrl+Shift+T` abre los temas. Hay nueve de [Omarchy](https://github.com/basecamp/omarchy), y puedes personalizar uno o crear otro con la IA que uses.

Un tema es un archivo `.toml` con colores, con los mismos nombres que usa Omarchy. Bastan tres:

```toml
name = "Lluvia de neón"
background = "#10141f"
foreground = "#cfd8ea"
accent = "#ff5fa2"
```

El botón «Abrir la carpeta de temas» muestra dónde ponerlos. Al guardar el archivo, Anya aplica el cambio al momento. Solo lee colores, así que un tema ajeno no puede traer código, y si un texto no se lee bien, lo corrige.

## Código

- `nucleo`: el estado del reproductor y sus reglas. No sabe nada de Tauri ni de Apple.
- `app`: la ventana, los permisos y `puente.js`, que traduce los eventos del reproductor de Apple. `precarga.js` quita esperas al poner canciones ([resultados](docs/rapidez.md)).
- Temas: `nucleo/src/tema.rs` lee y revisa los colores, `app/src/hoja.rs` los convierte en CSS para la web de Apple y `app/interfaz` es la ventana para elegirlos.

Al desarrollar, la sesión de Apple y tus temas se guardan en `.perfil`, que no se sube a Git. Para cerrar la sesión, borra su contenido menos la carpeta `temas`.

## Pruebas

```powershell
cargo +stable-x86_64-pc-windows-gnullvm test --workspace
```

```powershell
node --test app/src/puente.test.js app/src/precarga.test.js app/src/tema.test.js
```

La elección técnica está en [docs/adr/0001-reproduccion.md](docs/adr/0001-reproduccion.md) la arquitectura en [docs/adr/0002-arquitectura.md](docs/adr/0002-arquitectura.md) y los temas en [docs/adr/0003-temas.md](docs/adr/0003-temas.md).

Tareas abiertas: [docs/pendientes.md](docs/pendientes.md).
