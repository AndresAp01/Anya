# ADR-0002: Arquitectura de la aplicación

**Estado:** Aceptado (Patrick, 2026-12-29), con la vía A.
**Fecha:** 2026-12-29
**Decide:** Patrick
**Parte de:** [ADR-0001](0001-reproduccion.md), que confirma la reproducción en Windows con WebView2.

## Contexto

Patrick quiere una aplicación al estilo de Cider para Windows 11 y, más adelante, Linux. Preguntó si se puede evitar la página web de Apple. Hay tres hechos que limitan la respuesta:

- **No hay cuenta de desarrollador de Apple.** Cuesta 99 USD al año y Patrick la descartó por ahora. La suscripción a Apple Music no da acceso a la API oficial: la clave que firma los tokens [exige esa otra cuenta](https://developer.apple.com/forums/thread/661313).
- **El audio necesita un motor web.** Las canciones completas llevan DRM y no encontramos un SDK de Apple para aplicaciones de Windows.
- **La carga debe ser rápida.** Hoy una canción tarda unos segundos en empezar y no se ha medido por qué ([pendientes](../pendientes.md)).

## Decisión

Empezar por la vía A (la web de Apple dentro de Anya, con funciones propias alrededor) y separar el código para poder pasar a la vía C (interfaz propia con la API oficial) si algún día hay cuenta de desarrollador.

## Vías consideradas

| | A. Web de Apple con funciones propias | B. Interfaz propia sobre la web oculta | C. Interfaz propia con la API oficial |
|---|---|---|---|
| Qué ve el usuario | La web de Apple, más un minirreproductor y controles de Anya | Solo pantallas de Anya | Solo pantallas de Anya |
| De dónde salen los datos | De lo que muestra el reproductor de Apple | De la API interna de la web, con el token de Apple | De la API pública, con token propio |
| Costo | 0 | 0 | 99 USD al año |
| Trabajo | Bajo | Alto: hay que construir todas las pantallas | Alto: las mismas pantallas |
| Si Apple cambia su web | Falla alguna función; la música sigue | Puede dejar de funcionar toda la aplicación | No afecta |
| Riesgo con Apple | Medio | Alto | Bajo, con una duda abierta |

### Riesgos con Apple

Esto es una lectura de textos públicos, no asesoría legal.

- **A y B.** Los [términos de Apple](https://www.apple.com/legal/internet-services/itunes/us/terms.html) dicen que solo se puede acceder a sus servicios con software de Apple y sin modificarlo. También permiten cerrar la cuenta si Apple sospecha un incumplimiento. Una aplicación que envuelve su web no encaja con claridad en ese texto, así que ni siquiera A está libre de riesgo. Cambiar la apariencia de la web con temas lo aumenta.
- **B.** Además usa el token de la web de Apple para algo que no es su web. Un ingeniero de Apple [respondió en 2022](https://developer.apple.com/forums/thread/702228) que la única forma admitida es el token propio y que cualquier otra puede bloquearse en cualquier momento.
- **C.** Es la forma documentada. Queda una duda: [un desarrollador preguntó](https://developer.apple.com/forums/thread/864260) si MusicKit JS dentro de WebView2 está admitido y no vimos respuesta de Apple.

En ninguna vía se extrae audio ni se evita el DRM. Tampoco se copia el token de Apple para usarlo desde Rust.

### Por qué A primero

- Da una aplicación útil pronto, sin costo y con el menor riesgo de las dos vías gratuitas. [Sidra](https://github.com/wimpysworld/sidra) ya funciona así en Windows y Linux.
- B exige el mismo trabajo de pantallas que C, pero sobre una base que Apple puede cortar. Ese trabajo se aprovecha mejor con el token oficial.
- Lo construido alrededor (minirreproductor, bandeja, teclas, Discord, Last.fm) sirve igual en C.

Lo que se pierde es importante: con A, buscar y navegar por la biblioteca sigue siendo la web de Apple.

## Arquitectura

```text
┌────────────────────── Anya (Tauri 2, Rust) ───────────────────────┐
│                                                                   │
│  Ventana principal              Minirreproductor                  │
│  web de Apple + puente.js       interfaz propia (HTML/TS)         │
│          │  ▲                          ▲  │                       │
│   eventos│  │órdenes            estado │  │ órdenes               │
│          ▼  │                          │  ▼                       │
│  ┌──────────────┐   Evento    ┌──────────────────┐                │
│  │ Motor web    │ ──────────► │ Núcleo           │                │
│  │ (adaptador)  │ ◄────────── │ estado y reglas  │                │
│  └──────────────┘   Orden     └──────────────────┘                │
│                                  │  ▲                             │
│                                  ▼  │                             │
│              Integraciones: teclas y panel multimedia, bandeja,   │
│              notificaciones; después Discord y Last.fm            │
└───────────────────────────────────────────────────────────────────┘
```

### Piezas

| Pieza | Responsabilidad | No hace |
|---|---|---|
| `nucleo` (biblioteca Rust) | Guarda el estado del reproductor, valida órdenes y reparte cambios | No conoce Tauri, WebView2 ni la web de Apple |
| `app` (binario Tauri) | Crea ventanas, contiene el motor web y conecta las integraciones | No decide reglas de reproducción |
| `puente.js` | Traduce entre el reproductor de Apple y los mensajes de Anya | No toca el token ni hace peticiones propias |
| `precarga.js` | Quita esperas al poner canciones ([rapidez.md](../rapidez.md)) | No lee el token ni pide canciones o licencias por su cuenta |
| Interfaz propia | Dibuja el estado que recibe y envía órdenes | No habla con la web de Apple |

Solo hay dos paquetes de Rust. Las integraciones empiezan como módulos de `app` y se separan solo si hace falta.

### El contrato

Es la parte que permite cambiar de A a C, o de motor en Linux, sin rehacer lo demás:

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

El núcleo recibe `Evento` y emite `Orden`. En C se añadiría otro contrato para el catálogo y la biblioteca. No se escribe ahora porque nada lo usaría.

### Decisiones técnicas

- **Tauri 2 en lugar de solo `wry`.** Es la misma base que el prototipo y añade bandeja, instalador, actualizaciones y permisos.
- **Dos ventanas, no dos webs en una.** Poner varias webs en una misma ventana sigue detrás de la opción `unstable` de Tauri. El minirreproductor en ventana aparte evita depender de ella.
- **Eventos en lugar de sondeo.** La sonda actual pregunta cada segundo. `puente.js` se suscribirá a los eventos del reproductor, como hace Sidra.
- **TypeScript sin framework** para el minirreproductor, que es una sola pantalla. Se revisa si se llega a C.
- **Teclas multimedia.** El motor de Edge puede publicar por su cuenta la canción en el panel de Windows. Hay que comprobarlo antes de añadir otra integración, para no mostrarla dos veces.

### Seguridad

- La web de Apple es contenido remoto: solo puede enviar los mensajes del contrato, sin acceso a archivos, comandos ni otras funciones de Tauri.
- Rust comprueba que el mensaje viene de `music.apple.com` y descarta lo que no entiende.
- La ventana principal solo navega por dominios de Apple; los demás enlaces se abren en el navegador.
- La sesión vive en el perfil de WebView2 dentro de los datos del usuario, no en la carpeta del proyecto. Anya nunca lee ni registra la contraseña ni los tokens.

### Rapidez

*Medido el 2026-12-30; ver [rapidez.md](../rapidez.md). Esto era el plan.* Primero se mide, porque no sabemos la causa. `puente.js` anotará el tiempo entre la pulsación, la orden, el estado "cargando" y el primer avance de la canción, y se comparará con Edge. Si Edge tarda lo mismo, el margen de mejora en A será pequeño.

Hay una pista, aún sin comprobar aquí: [Sidra midió](https://github.com/wimpysworld/sidra/blob/main/docs/SPECIFICATION.md#fast-playlist-start) de 17 a 22 segundos al iniciar una lista de 1.787 canciones, porque la web pide las canciones página a página. Solo explicaría la demora en listas grandes.

### Linux

WebKitGTK, el motor de Tauri en Linux, no trae Widevine. `nucleo` se reutiliza y cambia el motor. Hay dos candidatos que otros proyectos dicen usar con éxito, y habrá que probarlos cuando toque:

- el Electron de castLabs ([Sidra](https://github.com/wimpysworld/sidra)), con el inconveniente de que no ofrece audio sin pérdida en Linux;
- QtWebEngine con el Widevine instalado en el sistema ([Scratter](https://github.com/scratterapp/scratter)).

### Pruebas

- `nucleo`: pruebas unitarias con un motor falso, sin red ni ventana.
- `puente.js`: pruebas con un reproductor de Apple simulado.
- Reproducción real: lista manual corta antes de cada versión, porque necesita una cuenta con suscripción.

## Consecuencias

- **Más fácil:** añadir integraciones, probar la lógica sin Apple y cambiar de motor.
- **Más difícil:** personalizar a fondo la búsqueda y la biblioteca mientras se siga en A.
- **Se revisa si:** hay cuenta de desarrollador, Apple bloquea la web dentro de WebView2 o se empieza con Linux.

## Etapas

1. **Base:** pasar el prototipo a Tauri con `nucleo`, `app` y `puente.js`. Tauri pide las herramientas de C++ de Microsoft y el PC de Patrick no las tiene, así que lo primero era comprobar si compila con el compilador alternativo del prototipo. **Sí compila** (2026-12-29), con dos ajustes: enlazar con las DLL de Windows (`.cargo/config.toml`) e incrustar el icono y el manifiesto sin `windres` (`app/recursos.rs`). `Orden` se añade en la etapa 3, cuando haya teclas o minirreproductor que la usen.
2. **Medir la carga** y decidir qué se puede acelerar. **Hecho** (2026-12-30): resultados en [rapidez.md](../rapidez.md).
3. **Uso diario:** teclas multimedia, bandeja, minirreproductor y notificaciones.
4. **Extras:** Discord, Last.fm, instalador y actualizaciones.
5. **Después:** Linux, y la vía C si hay cuenta de desarrollador.
