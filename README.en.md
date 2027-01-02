<div align="center">

<br />

<img src="docs/assets/logo.png" width="88" height="88" alt="Anya" />

# Anya

[Español](README.md) · English

**Apple Music in its own window, for Windows 11 and Linux, with the same Rust core.**

**[Repository](https://github.com/AndresAp01/Anya)** &nbsp;·&nbsp; **[Architecture](docs/adr/0002-arquitectura.md)** &nbsp;·&nbsp; **[Speed](docs/rapidez.md)** &nbsp;·&nbsp; **[To do](docs/pendientes.md)**<br />
<sub>The linked docs are in Spanish.</sub>

<br /><br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-en-light.svg" />
  <img src="docs/assets/hero-en-dark.svg" width="900" alt="Anya: Apple Music in its own window for Windows and Linux, with the same Rust core and a miniplayer with lyrics on Linux" />
</picture>

</div>

<br />

> The Apple Music web app works, but a browser tab is not an application: it has no window of its own, no song in the title and no separate profile, and it takes several seconds to start playing.
>
> **Anya wraps the Apple Music web app in a desktop application.** On Windows 11 it uses Tauri 2 with WebView2 and the DRM that already ships with Edge. On Linux it uses castLabs' Electron, which includes Widevine, and it also keeps running in the background and has a miniplayer with synced lyrics. It doesn't touch Apple's token or request licenses on its own. You need an active Apple Music subscription; on Linux it has only been tested on Omarchy (x86_64).

<br />

## How it compares

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/compare-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/compare-en-light.svg" />
  <img src="docs/assets/compare-en-dark.svg" width="900" alt="Comparison of Anya on Windows and on Linux with CEF from Rust and the browser" />
</picture>
</div>

<br />

| | **Anya on Windows** | **Anya on Linux** | CEF from Rust | Browser |
| :--- | :---: | :---: | :---: | :---: |
| **Engine** | Tauri 2 on WebView2 | castLabs' Electron | CEF | Its own |
| **DRM** | Yes, ships with Edge (Widevine / PlayReady) | Yes, Widevine on x86_64 | Requires VMP signing; not verified on Linux | Depends on the browser |
| **Rust** | Yes | Rust core, the rest JavaScript | Yes | — |
| **Own window and title** | Yes | Yes | Yes | No |
| **Background and tray icon** | Pending | Yes | — | No |
| **Miniplayer** | Pending | Yes, with lyrics | — | — |
| **Size** | Light: WebView2 is already on the system | About 270 MB | The most complex to maintain | — |
| **Cost** | 0 | 0 | 0 | 0 |

<details>
<summary>See the options considered and their risks</summary>

<br />

The decision is documented in [ADR-0001](docs/adr/0001-reproduccion.md). In short:

- **Route A (chosen):** Apple's web app inside Anya, with its own features around it. Cost 0, medium risk, and the music keeps working even if Apple changes its web app.
- **Route B:** a custom interface over the hidden web app using its internal token. Cost 0, but Apple can block it at any time.
- **Route C:** a custom interface with the official API (MusicKit JS). It is the documented way, but it requires an Apple developer account at 99 USD a year, ruled out for now.

On Linux, castLabs' Electron was chosen ([ADR-0003](docs/adr/0003-linux.md)). WebKitGTK, which Tauri would use there, doesn't ship Widevine. QtWebEngine was slower in testing (cached load, median of 5: 1.03 s versus 0.36 s, signed out) and needs Widevine separately.

No route extracts audio or bypasses the DRM. Nor is Apple's token copied to be used from Rust.

</details>

<br />

## Under the hood

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/arquitectura-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/arquitectura-en-light.svg" />
  <img src="docs/assets/arquitectura-en-dark.svg" width="900" alt="Anya: main window with Apple's web app and puente.js, Rust core, miniplayer on Linux and integrations" />
</picture>
</div>

<details>
<summary>See the pieces and the contract as text</summary>

<br />

| Piece | Responsibility | Does not |
| :--- | :--- | :--- |
| `nucleo` (Rust library) | Holds the player state, validates orders and distributes changes | Knows nothing about Tauri, WebView2 or Apple's web app |
| `app` (Tauri binary, Windows) | Creates the window, hosts the web engine and connects the integrations | Decide playback rules |
| `linux/` (Electron) | The same on Linux: window, background, tray icon and autostart | Copy the rules: it uses `nucleo` |
| `linux/nativo` | Exposes `nucleo` to Node with napi-rs | Have rules of its own |
| `puente.js` | Translates between Apple's player and Anya's messages | Touch the token or make requests of its own |
| `precarga.js` | Removes waits when starting songs ([rapidez.md](docs/rapidez.md)) | Read the token or request songs or licenses on its own |
| `linux/mini` (miniplayer) | Draws the state it receives and sends orders | Talk to Apple's web app |
| `linux/lib/letra.js` | Looks up lyrics on LRCLIB, only while lyrics are open | Use the Apple session or write to disk |

The contract that allows switching engines or moving to the official API without redoing the rest:

```rust
enum Evento {
    Sesion { iniciada: bool },
    Pista(Option<Pista>),          // title, artist, album, artwork, duration, link
    Estado(EstadoReproduccion),    // stopped, loading, playing, paused
    Posicion { segundos: f64 },
    Volumen(f32),
    Aleatorio(bool),
    Repetir(Repetir),             // off, one, all
    Cola(Vec<EnCola>),            // what comes next
    Error { codigo: String },
}

enum Orden {
    Reproducir, Pausar, Siguiente, Anterior,
    IrA { segundos: f64 }, IrACola { indice: u32 },
    Volumen { nivel: f32 }, Aleatorio { activo: bool }, Repetir { modo: Repetir },
}
```

Technical decisions (details in [ADR-0002](docs/adr/0002-arquitectura.md)):

- **On Windows, Tauri 2 instead of plain `wry`.** It is the same base and adds a tray, installer, updates and permissions.
- **Two windows, not two web views in one.** The miniplayer gets a separate window; in the Windows design, this also avoids depending on Tauri's `unstable` option.
- **Events instead of polling.** `puente.js` subscribes to the player rather than asking every second.
- **Miniplayer in HTML and JavaScript**, with no framework or build step ([ADR-0004](docs/adr/0004-minirreproductor.md)). Today it only exists on Linux.

</details>

<br />

## Speed

<div align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/rapidez-en-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/rapidez-en-light.svg" />
  <img src="docs/assets/rapidez-en-dark.svg" width="900" alt="Speed chart: on Windows, the first song drops from 2.3 s to 1.1 s and the next one from 0.55 s to 0.35 s; on Linux, blocking while scrolling the home page drops from 4.7 s to 1.7 s if it was scrolled beforehand, though not always" />
</picture>

<sub><b>[Method and full details](docs/rapidez.md)</b></sub>
</div>

<br />

### Starting songs (Windows)

Measured on 2026-12-30 on Windows 11 (150 Mb), from the click until the audio advances. Median of 5 launches per version.

| | Before | Now |
| :--- | ---: | ---: |
| **First song after opening Anya** | 2.3 s (2.2 to 2.4) | **1.1 s** (0.8 to 1.5) |
| **Next song** | 0.55 s (0.50 to 0.79) | **0.35 s** (0.30 to 0.44) |

`app/src/precarga.js` achieves the improvement without replacing Apple:

- **Starts the DRM when the page loads**, not on the first click: it generates a license request for a made-up key that never leaves the PC.
- **Connects to the audio servers early** when the mouse moves over the page, without sending data about any song.
- **Requests the Widevine certificate early**; it is public and the same for every song.
- **Doesn't repeat permissions**: it remembers for 10 minutes a permission the web app has already granted. Denials are not stored.

The license to decrypt each song is still always requested from Apple. Anya doesn't read the token or save anything to disk, and if something fails the web app does the same as before. What is still pending is in [docs/pendientes.md](docs/pendientes.md).

Linux uses the same `precarga.js`, but these times have not been measured there.

### Stutter while scrolling (Linux)

Measured on 2027-01-02 (RTX 3060, 200 Hz monitor): time the page was blocked during a 6 s automatic scroll, median of 3 launches. The time goes into the web app building the sections, so when Anya starts hidden, it scrolls through the home page beforehand.

| | Not pre-scrolled | Pre-scrolled |
| :--- | ---: | ---: |
| **New, signed out** | 4.3 s | **0.55 s** (0.4 to 3.2) |
| **Home, signed in** | 4.7 s (4.6 to 5.5) | **1.7 s** (0.6 to 5.5) |

It doesn't always help: signed in, one of the three launches did not improve and we don't know why. Anya only warms up the home page, not the other sections.

<br />

## Getting started

### Windows

On Windows, Anya runs from source: there is no installer yet, it is part of stage 4. On Windows 11 you need Rust and an active Apple Music subscription.

```powershell
cargo +stable-x86_64-pc-windows-gnullvm run
```

- When the window opens, sign in with your Apple account; the window title will show the song that is playing.
- **Visual Studio is not needed.** If the compiler is missing:  
  `rustup toolchain install stable-x86_64-pc-windows-gnullvm --profile minimal`
- During development, the Apple session is stored in `.perfil` (ignored by Git). Delete that folder to sign out.

### Linux

Only tested on Omarchy (x86_64). You need an active subscription. It uses castLabs' Electron, which downloads Widevine the first time. The design is in [ADR-0003](docs/adr/0003-linux.md).

**With the package** (no Node or Rust): download `Anya-<version>-linux-x86_64.tar.gz` and its `.sha256` from [Releases](https://github.com/AndresAp01/Anya/releases/latest) and, in that folder:

```bash
sha256sum -c Anya-*.tar.gz.sha256
tar -xzf Anya-*-linux-x86_64.tar.gz
./Anya-*-linux-x86_64/instalar.sh
```

It installs into `~/.local/share/anya-app`, without administrator rights; you can delete the download afterwards. On systems that restrict unprivileged user namespaces (Ubuntu 23.10 and later), the installer prints the two commands needed; it is not tested there. To update, repeat the steps with the new version. To remove it, delete `~/.local/share/anya-app` and `~/.local/share/applications/anya.desktop` (and `~/.config/anya` to erase the session too).

**From source** you also need Node 22.12 or later and Rust:

```bash
./linux/instalar.sh      # builds and adds Anya to the app launcher
```

The launcher entry points to this copy of the repository: if you move it, run the script again.

- When you close the window, Anya **keeps running in the background** and the music doesn't stop. Quit with `Ctrl+Q` or from its tray icon.
- That same icon has «Abrir al iniciar sesión» (open at login), off by default. When opened this way it starts hidden and prepares the home page.
- Music can be controlled from the Omarchy bar (MPRIS): play, pause and change songs.
- The Apple session is stored in `~/.config/anya`.

#### Miniplayer

Open it from the tray icon or with `Ctrl+M` in the main window. It is a 360×540 card with large artwork, the title, artist and album, the progress bar and the previous, play/pause and next buttons ([ADR-0004](docs/adr/0004-minirreproductor.md)).

- **Synced lyrics** (`L`): the line being sung stays centered, large, glowing and with its letters waving; clicking a line jumps there. They come from [LRCLIB](https://lrclib.net), so some songs are missing and others come unsynced ([ADR-0005](docs/adr/0005-letra.md)).
- **Volume** with the mouse wheel or the up and down arrows.
- **Extras** (`M`), folded under an arrow: volume, shuffle, repeat, up next (`C`, the next 30 songs), copy link and sleep timer (`T`: 15, 30 or 60 minutes, or at the end of the song).
- **Compact mode** (`K`): a 360×112 strip with artwork, title, artist, the three buttons and a progress line. No lyrics, queue or extras; volume still works with the wheel or the arrows.
- `Space` pauses or resumes, the left and right arrows skip 5 s, and `Esc` or `Ctrl+M` close it.
- On Hyprland it floats, stays pinned on top and has no Omarchy title bar, without touching your configuration files.
- It uses your Omarchy theme colors and changes with them; outside Omarchy, fixed dark colors. It respects the reduced motion preference.
- Animations have a cost. With a mockup at 200 Hz, before the extras and lyrics: about 17% of one CPU core while playing and 0% when paused. With the lyrics waving, 14%.

#### Icon

The default icon is **Brasa**. In the tray icon menu, «Icono» (icon) lets you choose among eight; the proposals and their sources are in [docs/assets/icono/](docs/assets/icono/README.md).

For development, inside `linux/`:

```bash
npm ci && node node_modules/electron/install.js
npm run nativo           # the core as a Node module
npm run dev              # the session goes to .perfil
npm test
```

<details>
<summary><b>Testing and development on Windows and the core</b></summary>

<br />

```powershell
cargo +stable-x86_64-pc-windows-gnullvm test --workspace
```

```powershell
node --test app/src/puente.test.js app/src/precarga.test.js
```

- `nucleo`: unit tests with a fake engine, with no network or window.
- `puente.js`: tests with a simulated Apple player.
- Real playback: a short manual checklist before each version, because it needs a subscribed account.

Decisions: [playback](docs/adr/0001-reproduccion.md), [architecture](docs/adr/0002-arquitectura.md), [Linux](docs/adr/0003-linux.md), [miniplayer](docs/adr/0004-minirreproductor.md) and [lyrics](docs/adr/0005-letra.md). Open tasks: [docs/pendientes.md](docs/pendientes.md).

</details>

<br />

## Security and limits

- **Apple's web app is remote content.** It can only send the messages in the contract, and only from `https://music.apple.com` (on Windows, `allow-evento` in `app/capabilities/web-de-apple.json`; on Linux, `linux/lib/mensajes.js`), with no access to files or commands.
- **Rust validates the message.** It discards what it doesn't understand, and links outside Apple domains open in the system browser, only if they are `http` or `https`.
- **Permissions on Linux:** Apple domains are only granted DRM, full screen and copy to clipboard.
- **The miniplayer** only fetches artwork from `mzstatic.com` over the internet (its page's content policy). Lyrics, copying the link and the timer are handled by the main process; the window only asks for them.
- **Lyrics come from a third party.** Only while lyrics are open, Anya sends [LRCLIB](https://lrclib.net) the song's title, artist, album and duration (as with any web request, it also sees your IP address). Nothing from your Apple account is sent. What is found is kept in memory until you quit, not on disk, and LRCLIB does not publish a license for the lyrics.
- **The session is stored unencrypted.** Anyone who can read `~/.config/anya` has your Apple session: don't share it, don't push it with your dotfiles, and delete it (with Anya closed) to sign out on that computer.
- **The session** lives in the WebView2 profile on Windows and in `~/.config/anya` on Linux; during development, in `.perfil`, which Git ignores. Anya never reads or logs your password or tokens.
- **No DRM shortcuts.** No audio is extracted, the license is not bypassed and no requests of its own are made with the user's session.
- **Bundled browser.** castLabs' Electron is usually somewhat behind the official one (0.1.0 ships 45.5.0), so its Chromium fixes arrive later.
- **Risk with Apple.** This is a reading of public texts, not legal advice: Apple's terms don't clearly address an app that wraps its web app. It is explained in [ADR-0002](docs/adr/0002-arquitectura.md).

<br />

## Project status

| Stage | Status |
| :--- | :--- |
| 1. **Foundation:** move the prototype to Tauri with `nucleo`, `app` and `puente.js` | **Done** (builds without Visual Studio) |
| 2. **Measure loading** and decide what can be sped up | **Done** ([rapidez.md](docs/rapidez.md)) |
| 3. **Daily use:** background, tray icon and start at login | **Linux: done** · Windows: pending |
| 3. **Daily use:** miniplayer with lyrics, extras and compact mode | **Linux: done** · Windows: pending |
| 3. **Daily use:** media keys and notifications | **Linux: control from the bar** (physical keys untested) · Windows: pending · notifications: pending |
| 4. **Extras:** Discord, Last.fm, installer and updates | Pending |
| 5. **Later:** Linux and route C if there is a developer account | **Linux: first version done** · route C pending |

**Linux:** uses castLabs' Electron; `nucleo`, `puente.js` and `precarga.js` are the same as on Windows. Windows therefore receives the changes to the core and the bridge, plus the new icon, but has no miniplayer and none of this has been tested there. Known limits: no ARM64, it uses memory in the background, sections not yet visited may stutter the first time and, according to [Sidra](https://github.com/wimpysworld/sidra/wiki), Apple's web app does not offer lossless audio on Linux.

<br />

## License

[MIT](LICENSE). The package ships castLabs' Electron and Rust libraries, with their licenses in `licencias/`. It does not include Widevine: it is downloaded from Google the first time Anya opens.

<br />

## Philosophy

Anya is a personal project that puts **early usefulness, zero cost and the lowest possible risk** among the free options first: use Apple's official web app inside a native window while there is no developer account, and keep the logic separate so it can migrate to the official MusicKit JS API once there is one. Until then, the interface remains Apple's.

What it doesn't do: extract audio, bypass the DRM or take over the web app's token. Decisions and open tasks live in [`docs/`](docs/).

<br />

---

<div align="center">

<sub>
Documentation: <a href="docs/adr/0001-reproduccion.md">ADR-0001</a> · <a href="docs/adr/0002-arquitectura.md">ADR-0002</a> · <a href="docs/adr/0003-linux.md">ADR-0003</a> · <a href="docs/adr/0004-minirreproductor.md">ADR-0004</a> · <a href="docs/adr/0005-letra.md">ADR-0005</a> · <a href="docs/rapidez.md">Speed</a> · <a href="docs/pendientes.md">To do</a><br />
Personal project by <a href="https://github.com/AndresAp01">AndresAp01</a> · Not affiliated with Apple Inc.
</sub>

</div>
