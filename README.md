<div align="center">

<br />

<img src="docs/assets/logo.png" width="88" height="88" alt="Anya" />

# Anya

**Apple Music en una ventana propia. En Windows 11, Rust + Tauri 2 sobre WebView2; en Linux, Electron de castLabs con el mismo núcleo en Rust.**

**[Repositorio](https://github.com/AndresAp01/Anya)** &nbsp;·&nbsp; **[Arquitectura](docs/adr/0002-arquitectura.md)** &nbsp;·&nbsp; **[Rapidez](docs/rapidez.md)** &nbsp;·&nbsp; **[Pendientes](docs/pendientes.md)**

<br /><br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.svg" />
  <img src="docs/assets/hero-dark.svg" width="900" alt="Anya: Apple Music en una ventana propia con Tauri 2, Rust y WebView2 para Windows" />
</picture>

</div>

<br />

> La web de Apple Music funciona, pero una pestaña del navegador no es una aplicación: no tiene ventana propia, ni título con la canción, ni un perfil separado, y tarda varios segundos en empezar a sonar.
>
> **Anya es un envoltorio nativo y ligero para Windows 11.** Carga `music.apple.com` en una ventana de Tauri 2 con WebView2, usa el motor DRM que ya trae Edge y acelera la carga de canciones sin tocar el token de Apple ni pedir licencias por su cuenta. Hace falta una suscripción activa a Apple Music.

<br />

## Cómo se compara

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/compare-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/compare-light.svg" />
  <img src="docs/assets/compare-dark.svg" width="900" alt="Comparación de Anya con Electron de castLabs, CEF desde Rust y el navegador" />
</picture>
</div>

<br />

| | **Anya** (Rust + WebView2 / Tauri 2) | Electron de castLabs | CEF desde Rust | Navegador |
| :--- | :---: | :---: | :---: | :---: |
| **DRM en Windows** | **Sí**, viene con Edge (Widevine / PlayReady) | Sí, con firma VMP de producción | Requiere firma VMP | Sí, en el navegador |
| **DRM en Linux** | Con Electron de castLabs (WebKitGTK no trae Widevine) | Sí en x86_64, sin ARM64 | Sin comprobar | Depende del navegador |
| **Coste** | **0** | 0 | 0 | 0 |
| **Rust** | **Sí** | No (Electron) | Sí | — |
| **Ventana e integración propias** | **Sí** (ventana, título, bandeja y teclas en camino) | Sí | Sí | No |
| **Peso** | Ligero: WebView2 ya está en el sistema | Más pesado | El más complejo de mantener | — |

<details>
<summary>Ver las opciones evaluadas y sus riesgos</summary>

<br />

La decisión está documentada en [ADR-0001](docs/adr/0001-reproduccion.md). En resumen:

- **Vía A (elegida):** la web de Apple dentro de Anya, con funciones propias alrededor. Coste 0, riesgo medio, y la música sigue funcionando aunque Apple cambie su web.
- **Vía B:** interfaz propia sobre la web oculta usando su token interno. Coste 0, pero Apple puede bloquearla en cualquier momento.
- **Vía C:** interfaz propia con la API oficial (MusicKit JS). Es la forma documentada, pero requiere una cuenta de desarrollador de Apple de 99 USD al año, descartada por ahora.

En ninguna vía se extrae audio ni se evita el DRM. Tampoco se copia el token de Apple para usarlo desde Rust.

</details>

<br />

## Bajo el capó

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/arquitectura-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/arquitectura-light.svg" />
  <img src="docs/assets/arquitectura-dark.svg" width="900" alt="Anya: ventana principal con web de Apple y puente.js, núcleo en Rust, minirreproductor e integraciones" />
</picture>
</div>

<details>
<summary>Ver las piezas y el contrato en texto</summary>

<br />

| Pieza | Responsabilidad | No hace |
| :--- | :--- | :--- |
| `nucleo` (biblioteca Rust) | Guarda el estado del reproductor, valida órdenes y reparte cambios | No conoce Tauri, WebView2 ni la web de Apple |
| `app` (binario Tauri) | Crea ventanas, contiene el motor web y conecta las integraciones | No decide reglas de reproducción |
| `puente.js` | Traduce entre el reproductor de Apple y los mensajes de Anya | No toca el token ni hace peticiones propias |
| `precarga.js` | Quita esperas al poner canciones ([rapidez.md](docs/rapidez.md)) | No lee el token ni pide canciones o licencias por su cuenta |
| Temas (`tema.rs`, `hoja.rs`, `app/interfaz`) | Revisan los colores, los convierten en CSS y dibujan la ventana para elegirlos | No aceptan CSS ni código de un tema |
| Interfaz propia | Dibuja el estado que recibe y envía órdenes | No habla con la web de Apple |

El contrato que permite cambiar de motor o pasar a la API oficial sin rehacer lo demás:

```rust
enum Evento {
    Sesion { iniciada: bool },
    Pista(Option<Pista>),          // título, artista, álbum, portada, duración
    Estado(EstadoReproduccion),    // detenido, cargando, sonando, en pausa
    Posicion { segundos: f64 },
    Volumen(f32),
    Error { codigo: String },
}

enum Orden { Reproducir, Pausar, Siguiente, Anterior, IrA { segundos: f64 }, Volumen(f32) }
```

Decisiones técnicas (detalle en [ADR-0002](docs/adr/0002-arquitectura.md)):

- **Tauri 2 en lugar de solo `wry`.** Es la misma base y añade bandeja, instalador, actualizaciones y permisos.
- **Dos ventanas, no dos webs en una.** El minirreproductor va en ventana aparte para no depender de la opción `unstable` de Tauri.
- **Eventos en lugar de sondeo.** `puente.js` se suscribe al reproductor en vez de preguntar cada segundo.
- **TypeScript sin framework** para el minirreproductor, que es una sola pantalla.

</details>

<br />

## Rapidez al poner canciones

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/rapidez-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/rapidez-light.svg" />
  <img src="docs/assets/rapidez-dark.svg" width="900" alt="Gráfica de rapidez: primera canción de 2.3 s a 1.1 s, siguiente canción de 0.55 s a 0.35 s" />
</picture>

<sub>Medido el 2026-12-30 en Windows 11 (150 Mb) · Mediana de 5 arranques por versión · **[Detalle completo](docs/rapidez.md)**</sub>
</div>

<br />

| | Antes | Ahora |
| :--- | ---: | ---: |
| **Primera canción tras abrir Anya** | 2.3 s (de 2.2 a 2.4) | **1.1 s** (de 0.8 a 1.5) |
| **Siguiente canción** | 0.55 s (de 0.50 a 0.79) | **0.35 s** (de 0.30 a 0.44) |

`app/src/precarga.js` consigue la mejora sin sustituir a Apple:

- **Enciende el DRM al cargar la página**, no en la primera pulsación: se genera una petición de licencia para una clave inventada que no sale del PC.
- **Conecta antes con los servidores de audio** al mover el ratón por la página, sin enviar datos de ninguna canción.
- **Pide antes el certificado de Widevine**, que es público y el mismo para todas las canciones.
- **No repite permisos**: recuerda durante 10 minutos un permiso ya concedido por la web. Los rechazos no se guardan.

La licencia para descifrar cada canción se sigue pidiendo a Apple siempre. Anya no lee el token ni guarda nada en disco, y si algo falla la web hace lo mismo que antes. Lo que queda pendiente está en [docs/pendientes.md](docs/pendientes.md).

<br />

## Temas

`Ctrl+Shift+T` abre los temas. Hay nueve de [Omarchy](https://github.com/basecamp/omarchy), y puedes personalizar uno o crear otro con la IA que uses.

Un tema es un archivo `.toml` con colores, con los mismos nombres que usa Omarchy. Bastan tres:

```toml
name = "Lluvia de neón"
background = "#10141f"
foreground = "#cfd8ea"
accent = "#ff5fa2"
```

El botón «Abrir la carpeta de temas» muestra dónde ponerlos. Al guardar el archivo, Anya aplica el cambio al momento. Solo lee colores, así que un tema ajeno no puede traer código, y si un texto no se lee bien, lo corrige. Detalle en [ADR-0004](docs/adr/0004-temas.md). Por ahora solo están en Windows.

<br />

## Empezar

### Windows

Hoy el proyecto se ejecuta desde el código en **Windows 11** (no hay instalador todavía, es parte de la etapa 4). Necesitas Rust y una suscripción activa a Apple Music.

```powershell
cargo +stable-x86_64-pc-windows-gnullvm run
```

- Al abrirse la ventana, inicia sesión con tu cuenta de Apple; el título de la ventana mostrará la canción que suena.
- **No hace falta Visual Studio.** Si falta el compilador:  
  `rustup toolchain install stable-x86_64-pc-windows-gnullvm --profile minimal`
- Al desarrollar, la sesión de Apple y tus temas se guardan en `.perfil` (ignorada por Git). Para cerrar la sesión, borra su contenido menos la carpeta `temas`.

### Linux

Probada en Omarchy (x86_64). Hacen falta Node 22.12 o posterior, Rust y una suscripción activa. Usa Electron de castLabs, que descarga Widevine la primera vez. El diseño está en [ADR-0003](docs/adr/0003-linux.md).

```bash
./linux/instalar.sh      # compila y añade Anya al lanzador
```

- Al cerrar la ventana, Anya **sigue en segundo plano** y la música no se corta. Se sale con `Ctrl+Q` o desde su icono en la barra.
- En ese mismo icono está «Abrir al iniciar sesión», apagado por defecto.
- La sesión de Apple se guarda en `~/.config/anya`.

Para desarrollar, dentro de `linux/`:

```bash
npm ci && node node_modules/electron/install.js
npm run nativo           # el núcleo como módulo de Node
npm run dev              # la sesión va a .perfil
npm test
```

<details>
<summary><b>Pruebas y desarrollo en Windows</b></summary>

<br />

```powershell
cargo +stable-x86_64-pc-windows-gnullvm test --workspace
```

```powershell
node --test app/src/puente.test.js app/src/precarga.test.js app/src/tema.test.js
```

- `nucleo`: pruebas unitarias con un motor falso, sin red ni ventana.
- `puente.js`: pruebas con un reproductor de Apple simulado.
- Reproducción real: lista manual corta antes de cada versión, porque necesita una cuenta con suscripción.

La elección técnica está en [docs/adr/0001-reproduccion.md](docs/adr/0001-reproduccion.md), la arquitectura en [docs/adr/0002-arquitectura.md](docs/adr/0002-arquitectura.md) y los temas en [docs/adr/0004-temas.md](docs/adr/0004-temas.md). Tareas abiertas: [docs/pendientes.md](docs/pendientes.md).

</details>

<br />

## Seguridad y límites

- **La web de Apple es contenido remoto.** Solo puede enviar los mensajes del contrato, abrir la ventana de temas y avisar de que un tema no encaja (`app/capabilities/web-de-apple.json`, limitado a `https://music.apple.com`), sin acceso a archivos, comandos ni otras funciones de Tauri.
- **Rust valida el origen y el mensaje.** Descarta lo que no entiende, y los enlaces fuera de dominios de Apple se abren en el navegador del sistema, solo si son `http` o `https`.
- **La sesión vive en el perfil de WebView2**, no en la carpeta del proyecto. Anya nunca lee ni registra la contraseña ni los tokens.
- **Sin atajos con el DRM.** No se extrae audio, no se evade la licencia y no se hacen peticiones propias con la sesión del usuario.
- **Riesgo con Apple.** Esto es una lectura de textos públicos, no asesoría legal: los términos de Apple no contemplan con claridad una app que envuelve su web. Está explicado en [ADR-0002](docs/adr/0002-arquitectura.md).

<br />

## Estado del proyecto

| Etapa | Estado |
| :--- | :--- |
| 1. **Base:** pasar el prototipo a Tauri con `nucleo`, `app` y `puente.js` | **Hecho** (compila sin Visual Studio) |
| 2. **Medir la carga** y decidir qué se puede acelerar | **Hecho** ([rapidez.md](docs/rapidez.md)) |
| 3. **Uso diario:** teclas multimedia, bandeja, minirreproductor y notificaciones | **En curso** |
| 4. **Extras:** Discord, Last.fm, instalador y actualizaciones | Pendiente |
| 5. **Después:** Linux y la vía C si hay cuenta de desarrollador | **Linux: primera versión**; vía C pendiente |

**Linux:** WebKitGTK no trae Widevine, así que usa el Electron de castLabs. `nucleo`, `puente.js` y `precarga.js` son los mismos que en Windows ([ADR-0003](docs/adr/0003-linux.md)).

<br />

## Filosofía

Anya es un proyecto personal que prioriza **utilidad pronto, coste 0 y el menor riesgo posible** dentro de lo gratuito: usar la web oficial de Apple dentro de una ventana nativa mientras no haya cuenta de desarrollador, y mantener la lógica separada para poder migrar a la API oficial MusicKit JS cuando la haya. La interfaz sigue siendo la de Apple hasta entonces.

Lo que no hace: extraer audio, saltarse el DRM ni apropiarse del token de la web. Las decisiones y tareas abiertas viven en [`docs/`](docs/).

<br />

---

<div align="center">

<sub>
Documentación: <a href="docs/adr/0001-reproduccion.md">ADR-0001</a> · <a href="docs/adr/0002-arquitectura.md">ADR-0002</a> · <a href="docs/adr/0003-linux.md">ADR-0003</a> · <a href="docs/adr/0004-temas.md">ADR-0004</a> · <a href="docs/rapidez.md">Rapidez</a> · <a href="docs/pendientes.md">Pendientes</a><br />
Proyecto personal de <a href="https://github.com/AndresAp01">AndresAp01</a> · Sin afiliación con Apple Inc.
</sub>

</div>
