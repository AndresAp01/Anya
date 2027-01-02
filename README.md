<div align="center">

<br />

<img src="docs/assets/logo.png" width="88" height="88" alt="Anya" />

# Anya

Español · [English](README.en.md)

**Apple Music en una ventana propia, para Windows 11 y Linux, con el mismo núcleo en Rust.**

**[Repositorio](https://github.com/AndresAp01/Anya)** &nbsp;·&nbsp; **[Arquitectura](docs/adr/0002-arquitectura.md)** &nbsp;·&nbsp; **[Rapidez](docs/rapidez.md)** &nbsp;·&nbsp; **[Pendientes](docs/pendientes.md)**

<br /><br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-light.svg" />
  <img src="docs/assets/hero-dark.svg" width="900" alt="Anya: Apple Music en una ventana propia para Windows y Linux, con el mismo núcleo en Rust y un minirreproductor con letra en Linux" />
</picture>

</div>

<br />

> La web de Apple Music funciona, pero una pestaña del navegador no es una aplicación: no tiene ventana propia, ni título con la canción, ni un perfil separado, y tarda varios segundos en empezar a sonar.
>
> **Anya envuelve la web de Apple Music en una aplicación de escritorio.** En Windows 11 usa Tauri 2 con WebView2 y el DRM que ya trae Edge. En Linux usa el Electron de castLabs, que incluye Widevine, y además sigue en segundo plano y tiene minirreproductor con letra sincronizada. No toca el token de Apple ni pide licencias por su cuenta. Hace falta una suscripción activa a Apple Music; en Linux solo se ha probado en Omarchy (x86_64).

<br />

## Cómo se compara

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/compare-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/compare-light.svg" />
  <img src="docs/assets/compare-dark.svg" width="900" alt="Comparación de Anya en Windows y en Linux con CEF desde Rust y el navegador" />
</picture>
</div>

<br />

| | **Anya en Windows** | **Anya en Linux** | CEF desde Rust | Navegador |
| :--- | :---: | :---: | :---: | :---: |
| **Motor** | Tauri 2 sobre WebView2 | Electron de castLabs | CEF | El suyo |
| **DRM** | Sí, viene con Edge (Widevine / PlayReady) | Sí, Widevine en x86_64 | Requiere firma VMP; en Linux, sin comprobar | Depende del navegador |
| **Rust** | Sí | Núcleo en Rust, el resto JavaScript | Sí | — |
| **Ventana y título propios** | Sí | Sí | Sí | No |
| **Segundo plano e icono en la barra** | Pendiente | Sí | — | No |
| **Minirreproductor** | Pendiente | Sí, con letra | — | — |
| **Peso** | Ligero: WebView2 ya está en el sistema | Unos 270 MB | El más complejo de mantener | — |
| **Coste** | 0 | 0 | 0 | 0 |

<details>
<summary>Ver las opciones evaluadas y sus riesgos</summary>

<br />

La decisión está documentada en [ADR-0001](docs/adr/0001-reproduccion.md). En resumen:

- **Vía A (elegida):** la web de Apple dentro de Anya, con funciones propias alrededor. Coste 0, riesgo medio, y la música sigue funcionando aunque Apple cambie su web.
- **Vía B:** interfaz propia sobre la web oculta usando su token interno. Coste 0, pero Apple puede bloquearla en cualquier momento.
- **Vía C:** interfaz propia con la API oficial (MusicKit JS). Es la forma documentada, pero requiere una cuenta de desarrollador de Apple de 99 USD al año, descartada por ahora.

En Linux se eligió Electron de castLabs ([ADR-0003](docs/adr/0003-linux.md)). WebKitGTK, que es lo que usaría Tauri allí, no trae Widevine. QtWebEngine fue más lento en las pruebas (carga con caché, mediana de 5: 1.03 s frente a 0.36 s, sin sesión) y necesita Widevine aparte.

En ninguna vía se extrae audio ni se evita el DRM. Tampoco se copia el token de Apple para usarlo desde Rust.

</details>

<br />

## Bajo el capó

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/arquitectura-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/arquitectura-light.svg" />
  <img src="docs/assets/arquitectura-dark.svg" width="900" alt="Anya: ventana principal con la web de Apple y puente.js, núcleo en Rust, minirreproductor en Linux e integraciones" />
</picture>
</div>

<details>
<summary>Ver las piezas y el contrato en texto</summary>

<br />

| Pieza | Responsabilidad | No hace |
| :--- | :--- | :--- |
| `nucleo` (biblioteca Rust) | Guarda el estado del reproductor, valida órdenes y reparte cambios | No conoce Tauri, WebView2 ni la web de Apple |
| `app` (binario Tauri, Windows) | Crea la ventana, contiene el motor web y conecta las integraciones | No decide reglas de reproducción |
| `linux/` (Electron) | Lo mismo en Linux: ventana, segundo plano, icono en la barra y arranque | No copia las reglas: usa `nucleo` |
| `linux/nativo` | Expone `nucleo` a Node con napi-rs | No tiene reglas propias |
| `puente.js` | Traduce entre el reproductor de Apple y los mensajes de Anya | No toca el token ni hace peticiones propias |
| `precarga.js` | Quita esperas al poner canciones ([rapidez.md](docs/rapidez.md)) | No lee el token ni pide canciones o licencias por su cuenta |
| `linux/mini` (minirreproductor) | Dibuja el estado que recibe y envía órdenes | No habla con la web de Apple |
| `linux/lib/letra.js` | Busca la letra en LRCLIB, solo con la letra abierta | No usa la sesión de Apple ni escribe en disco |

El contrato que permite cambiar de motor o pasar a la API oficial sin rehacer lo demás:

```rust
enum Evento {
    Sesion { iniciada: bool },
    Pista(Option<Pista>),          // título, artista, álbum, portada, duración, enlace
    Estado(EstadoReproduccion),    // detenido, cargando, sonando, en pausa
    Posicion { segundos: f64 },
    Volumen(f32),
    Aleatorio(bool),
    Repetir(Repetir),             // no, una, todo
    Cola(Vec<EnCola>),            // lo que viene después
    Error { codigo: String },
}

enum Orden {
    Reproducir, Pausar, Siguiente, Anterior,
    IrA { segundos: f64 }, IrACola { indice: u32 },
    Volumen { nivel: f32 }, Aleatorio { activo: bool }, Repetir { modo: Repetir },
}
```

Decisiones técnicas (detalle en [ADR-0002](docs/adr/0002-arquitectura.md)):

- **En Windows, Tauri 2 en lugar de solo `wry`.** Es la misma base y añade bandeja, instalador, actualizaciones y permisos.
- **Dos ventanas, no dos webs en una.** El minirreproductor va en ventana aparte; en el diseño de Windows, además, evita depender de la opción `unstable` de Tauri.
- **Eventos en lugar de sondeo.** `puente.js` se suscribe al reproductor en vez de preguntar cada segundo.
- **Minirreproductor en HTML y JavaScript**, sin framework ni paso de compilación ([ADR-0004](docs/adr/0004-minirreproductor.md)). Hoy solo está en Linux.

</details>

<br />

## Rapidez

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/rapidez-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/rapidez-light.svg" />
  <img src="docs/assets/rapidez-dark.svg" width="900" alt="Gráfica de rapidez: en Windows, la primera canción baja de 2.3 s a 1.1 s y la siguiente de 0.55 s a 0.35 s; en Linux, el bloqueo al hacer scroll en la página de inicio baja de 4.7 s a 1.7 s si se recorrió antes, aunque no siempre" />
</picture>

<sub><b>[Método y detalle completo](docs/rapidez.md)</b></sub>
</div>

<br />

### Poner canciones (Windows)

Medido el 2026-12-30 en Windows 11 (150 Mb), desde la pulsación hasta que el audio avanza. Mediana de 5 arranques por versión.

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

Linux usa el mismo `precarga.js`, pero estos tiempos no se han medido allí.

### Tirones al hacer scroll (Linux)

Medido el 2027-01-02 (RTX 3060, monitor a 200 Hz): tiempo que la página estuvo bloqueada en un scroll automático de 6 s, mediana de 3 arranques. El tiempo se va en que la web construye las secciones, así que, cuando Anya arranca oculta, recorre antes la página de inicio.

| | Sin recorrer antes | Recorrida antes |
| :--- | ---: | ---: |
| **Novedades, sin sesión** | 4.3 s | **0.55 s** (de 0.4 a 3.2) |
| **Inicio, con sesión** | 4.7 s (de 4.6 a 5.5) | **1.7 s** (de 0.6 a 5.5) |

No siempre ayuda: con sesión, en uno de los tres arranques no mejoró y no sabemos por qué. En Anya solo se calienta la página de inicio; las demás secciones no.

<br />

## Empezar

### Windows

En Windows, Anya se ejecuta desde el código: no hay instalador todavía, es parte de la etapa 4. En Windows 11 necesitas Rust y una suscripción activa a Apple Music.

```powershell
cargo +stable-x86_64-pc-windows-gnullvm run
```

- Al abrirse la ventana, inicia sesión con tu cuenta de Apple; el título de la ventana mostrará la canción que suena.
- **No hace falta Visual Studio.** Si falta el compilador:  
  `rustup toolchain install stable-x86_64-pc-windows-gnullvm --profile minimal`
- Al desarrollar, la sesión de Apple se guarda en `.perfil` (ignorada por Git). Borra esa carpeta para cerrar la sesión.

### Linux

Probada solo en Omarchy (x86_64). Hace falta una suscripción activa. Usa Electron de castLabs, que descarga Widevine la primera vez. El diseño está en [ADR-0003](docs/adr/0003-linux.md).

**Con el paquete** (sin Node ni Rust): descarga `Anya-<versión>-linux-x86_64.tar.gz` y su `.sha256` desde [Releases](https://github.com/AndresAp01/Anya/releases/latest) y, en esa carpeta:

```bash
sha256sum -c Anya-*.tar.gz.sha256
tar -xzf Anya-*-linux-x86_64.tar.gz
./Anya-*-linux-x86_64/instalar.sh
```

Se instala en `~/.local/share/anya-app`, sin permisos de administrador; después puedes borrar lo descargado. En sistemas que restringen los espacios de nombres sin privilegios (Ubuntu 23.10 y posteriores), el instalador dice qué dos órdenes faltan; no está probado allí. Para actualizar, repite los pasos con la versión nueva. Para quitarla, borra `~/.local/share/anya-app` y `~/.local/share/applications/anya.desktop` (y `~/.config/anya` para borrar también la sesión).

**Desde el código** hacen falta además Node 22.12 o posterior y Rust:

```bash
./linux/instalar.sh      # compila y añade Anya al lanzador
```

El lanzador apunta a esta copia del repositorio: si la mueves, vuelve a ejecutar el script.

- Al cerrar la ventana, Anya **sigue en segundo plano** y la música no se corta. Se sale con `Ctrl+Q` o desde su icono en la barra.
- En ese mismo icono está «Abrir al iniciar sesión», apagado por defecto. Al abrirse así arranca oculta y prepara la página de inicio.
- La música se controla desde la barra de Omarchy (MPRIS): reproducir, pausar y cambiar de canción.
- La sesión de Apple se guarda en `~/.config/anya`.

#### Minirreproductor

Se abre desde el icono de la barra o con `Ctrl+M` en la ventana principal. Es una tarjeta de 360×540 con la portada en grande, el título, el artista y el álbum, la barra de progreso y los botones de anterior, reproducir o pausar y siguiente ([ADR-0004](docs/adr/0004-minirreproductor.md)).

- **Letra sincronizada** (`L`): la línea que se canta queda centrada, grande, con brillo y las letras ondeando; un clic en una línea salta ahí. Sale de [LRCLIB](https://lrclib.net), así que faltan algunas canciones y otras vienen sin sincronizar ([ADR-0005](docs/adr/0005-letra.md)).
- **Volumen** con la rueda del ratón o las flechas arriba y abajo.
- **Extras** (`M`), plegados bajo una flecha: volumen, aleatorio, repetir, a continuación (`C`, las 30 canciones siguientes), copiar enlace y temporizador (`T`: 15, 30 o 60 minutos, o al terminar la canción).
- **Modo compacto** (`K`): una franja de 360×112 con portada, título, artista, los tres botones y una línea de progreso. Sin letra, cola ni extras; el volumen sigue con la rueda o las flechas.
- `Espacio` pausa o reanuda, las flechas izquierda y derecha saltan 5 s y `Esc` o `Ctrl+M` lo cierran.
- En Hyprland flota, queda fijado encima y sin la barra de título de Omarchy, sin tocar tus archivos de configuración.
- Usa los colores de tu tema de Omarchy y cambia con él; fuera de Omarchy, colores oscuros fijos. Respeta la preferencia de movimiento reducido.
- Las animaciones cuestan. Con una maqueta a 200 Hz, antes de los extras y la letra: cerca del 17 % de un núcleo sonando y 0 % en pausa. Con la letra ondeando, 14 %.

#### Icono

El icono por defecto es **Brasa**. En el icono de la barra, «Icono» permite elegir entre ocho; las propuestas y sus fuentes están en [docs/assets/icono/](docs/assets/icono/README.md).

Para desarrollar, dentro de `linux/`:

```bash
npm ci && node node_modules/electron/install.js
npm run nativo           # el núcleo como módulo de Node
npm run dev              # la sesión va a .perfil
npm test
```

<details>
<summary><b>Pruebas y desarrollo en Windows y el núcleo</b></summary>

<br />

```powershell
cargo +stable-x86_64-pc-windows-gnullvm test --workspace
```

```powershell
node --test app/src/puente.test.js app/src/precarga.test.js
```

- `nucleo`: pruebas unitarias con un motor falso, sin red ni ventana.
- `puente.js`: pruebas con un reproductor de Apple simulado.
- Reproducción real: lista manual corta antes de cada versión, porque necesita una cuenta con suscripción.

Decisiones: [reproducción](docs/adr/0001-reproduccion.md), [arquitectura](docs/adr/0002-arquitectura.md), [Linux](docs/adr/0003-linux.md), [minirreproductor](docs/adr/0004-minirreproductor.md) y [letra](docs/adr/0005-letra.md). Tareas abiertas: [docs/pendientes.md](docs/pendientes.md).

</details>

<br />

## Seguridad y límites

- **La web de Apple es contenido remoto.** Solo puede enviar los mensajes del contrato, y solo desde `https://music.apple.com` (en Windows, `allow-evento` en `app/capabilities/web-de-apple.json`; en Linux, `linux/lib/mensajes.js`), sin acceso a archivos ni comandos.
- **Rust valida el mensaje.** Descarta lo que no entiende, y los enlaces fuera de dominios de Apple se abren en el navegador del sistema, solo si son `http` o `https`.
- **Permisos en Linux:** a los dominios de Apple solo se les concede el DRM, la pantalla completa y copiar al portapapeles.
- **El minirreproductor** solo trae de internet las portadas de `mzstatic.com` (política de contenido de su página). La letra, copiar el enlace y el temporizador los hace el proceso principal; la ventana solo los pide.
- **La letra sale de un tercero.** Solo con la letra abierta, Anya envía a [LRCLIB](https://lrclib.net) el título, el artista, el álbum y la duración de la canción (como en cualquier consulta web, ve también tu dirección IP). No se envía nada de la cuenta de Apple. Lo encontrado se guarda en memoria hasta salir, no en disco, y LRCLIB no publica licencia de las letras.
- **La sesión se guarda sin cifrar.** Quien pueda leer `~/.config/anya` tiene tu sesión de Apple: no la compartas, no la subas con tus dotfiles y bórrala (con Anya cerrada) para cerrar sesión en ese equipo.
- **La sesión** vive en el perfil de WebView2 en Windows y en `~/.config/anya` en Linux; al desarrollar, en `.perfil`, que Git ignora. Anya nunca lee ni registra la contraseña ni los tokens.
- **Sin atajos con el DRM.** No se extrae audio, no se evade la licencia y no se hacen peticiones propias con la sesión del usuario.
- **Navegador incluido.** El Electron de castLabs suele ir algo por detrás del oficial (la 0.1.0 lleva el 45.5.0), así que sus arreglos de Chromium llegan más tarde.
- **Riesgo con Apple.** Esto es una lectura de textos públicos, no asesoría legal: los términos de Apple no contemplan con claridad una app que envuelve su web. Está explicado en [ADR-0002](docs/adr/0002-arquitectura.md).

<br />

## Estado del proyecto

| Etapa | Estado |
| :--- | :--- |
| 1. **Base:** pasar el prototipo a Tauri con `nucleo`, `app` y `puente.js` | **Hecho** (compila sin Visual Studio) |
| 2. **Medir la carga** y decidir qué se puede acelerar | **Hecho** ([rapidez.md](docs/rapidez.md)) |
| 3. **Uso diario:** segundo plano, icono en la barra y arranque con la sesión | **Linux: hecho** · Windows: pendiente |
| 3. **Uso diario:** minirreproductor con letra, extras y modo compacto | **Linux: hecho** · Windows: pendiente |
| 3. **Uso diario:** teclas multimedia y notificaciones | **Linux: control desde la barra** (teclas físicas sin probar) · Windows: pendiente · notificaciones: pendientes |
| 4. **Extras:** Discord, Last.fm, instalador y actualizaciones | Pendiente |
| 5. **Después:** Linux y la vía C si hay cuenta de desarrollador | **Linux: primera versión hecha** · vía C pendiente |

**Linux:** usa el Electron de castLabs; `nucleo`, `puente.js` y `precarga.js` son los mismos que en Windows. Windows recibe por eso los cambios del núcleo y del puente, además del icono nuevo, pero no tiene minirreproductor y nada de esto se ha probado allí. Límites conocidos: sin ARM64, ocupa memoria en segundo plano, las secciones sin visitar pueden dar tirones la primera vez y, según [Sidra](https://github.com/wimpysworld/sidra/wiki), la web de Apple no ofrece audio sin pérdida en Linux.

<br />

## Licencia

[MIT](LICENSE). El paquete lleva el Electron de castLabs y bibliotecas de Rust, con sus licencias en `licencias/`. No incluye Widevine: se descarga de Google al abrir Anya por primera vez.

<br />

## Filosofía

Anya es un proyecto personal que prioriza **utilidad pronto, coste 0 y el menor riesgo posible** dentro de lo gratuito: usar la web oficial de Apple dentro de una ventana nativa mientras no haya cuenta de desarrollador, y mantener la lógica separada para poder migrar a la API oficial MusicKit JS cuando la haya. La interfaz sigue siendo la de Apple hasta entonces.

Lo que no hace: extraer audio, saltarse el DRM ni apropiarse del token de la web. Las decisiones y tareas abiertas viven en [`docs/`](docs/).

<br />

---

<div align="center">

<sub>
Documentación: <a href="docs/adr/0001-reproduccion.md">ADR-0001</a> · <a href="docs/adr/0002-arquitectura.md">ADR-0002</a> · <a href="docs/adr/0003-linux.md">ADR-0003</a> · <a href="docs/adr/0004-minirreproductor.md">ADR-0004</a> · <a href="docs/adr/0005-letra.md">ADR-0005</a> · <a href="docs/rapidez.md">Rapidez</a> · <a href="docs/pendientes.md">Pendientes</a><br />
Proyecto personal de <a href="https://github.com/AndresAp01">AndresAp01</a> · Sin afiliación con Apple Inc.
</sub>

</div>
