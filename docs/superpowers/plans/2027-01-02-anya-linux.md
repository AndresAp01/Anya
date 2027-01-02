# Anya en Linux: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Anya en Omarchy: la web de Apple Music en una ventana propia, con DRM, que sigue en segundo plano al cerrarla.

**Architecture:** Una aplicación Electron en `linux/` carga `music.apple.com`. Su preload imita `window.__TAURI_INTERNALS__.invoke`, así `app/src/puente.js` y `app/src/precarga.js` se usan sin cambios. El núcleo Rust se carga como módulo de Node.

**Tech Stack:** Electron de castLabs `v45.5.0+wvcus`, Node ≥ 22.12, Rust 2024 con `napi` 3.18, `napi-derive` 3.9 y `napi-build` 2.8, `node --test`.

**Spec:** [docs/adr/0003-linux.md](../../adr/0003-linux.md)

## Global Constraints

- `"electron": "github:castlabs/electron-releases#v45.5.0+wvcus"`, instalado con npm (pnpm falla con la etiqueta `+wvcus`).
- La versión de Windows no cambia de comportamiento; `linux/` queda fuera del workspace de Cargo de la raíz.
- `app/src/puente.js` y `app/src/precarga.js` no se modifican.
- Anya no lee, copia ni registra la contraseña ni los tokens.
- Dentro de Anya solo se navega por `https` en `apple.com` y sus subdominios; el resto `http`/`https` se abre en el navegador.
- La web solo puede enviar a Electron los eventos de `nucleo::Evento`.
- Textos, nombres y comentarios en español, como el resto del proyecto.
- No se instalan paquetes del sistema sin preguntar.

## Review Focus

- Sin red al abrir: se ve un aviso con un botón para reintentar, no una ventana en blanco (Task 3).
- Abrir Anya cuando ya está oculta: aparece la misma ventana, no una segunda que pelee por el perfil (Task 4).
- Salir de verdad mientras suena: el proceso termina aunque la web ponga `beforeunload` y la ventana intercepte el cierre (Task 4).
- Mensaje desde un marco o una página que no es Apple Music: se descarta (Task 3).
- La bandeja no aparece: abrir Anya desde el lanzador muestra la ventana y `Ctrl+Q` sale (Task 4).

---

### Task 1: `titulo` en `nucleo` y módulo de Node

**Files:**
- Move: `app/src/titulo.rs` → `nucleo/src/titulo.rs`
- Modify: `app/src/main.rs`, `nucleo/src/lib.rs`, `Cargo.toml` (`exclude = ["linux"]`), `.gitignore`
- Create: `linux/nativo/Cargo.toml` (con `[workspace]` propio, `crate-type = ["cdylib"]`), `linux/nativo/build.rs`, `linux/nativo/src/lib.rs`, `linux/nativo/nucleo.test.js`, `linux/package.json` (script `nativo`)

**Interfaces:**
- Produces: `nucleo::titulo::titulo(&Reproductor) -> String`.
- Produces: `linux/nucleo.node`, que exporta `new Reproductor()` con `aplicar(json: string): string | null`. Devuelve el título nuevo solo si cambió; lanza un error si el JSON no es un `Evento`.
- `npm run nativo`: `cargo build --release --manifest-path nativo/Cargo.toml && cp nativo/target/release/libanya_nativo.so nucleo.node`.

- [ ] **Step 1: Mover `titulo`** con su prueba; `app` lo usa como `nucleo::titulo`.
- [ ] **Step 2:** `cargo test -p nucleo` → PASS, incluida `muestra_lo_mas_importante_en_cada_momento`.
- [ ] **Step 3: Escribir `linux/nativo/nucleo.test.js`**

```js
test("devuelve el título solo cuando cambia", () => {
  const r = new Reproductor();
  const pista = JSON.stringify({ tipo: "pista", datos: { titulo: "Uno", artista: "Artista", album: "Álbum", portada: null, duracion: 200 } });
  assert.equal(r.aplicar(pista), "Uno · Artista");
  assert.equal(r.aplicar(pista), null);
  assert.equal(r.aplicar('{"tipo":"posicion","datos":{"segundos":5}}'), null);
});
test("rechaza lo que no es un evento", () => {
  assert.throws(() => new Reproductor().aplicar('{"tipo":"abrir_archivo","datos":"/"}'));
});
```

- [ ] **Step 4:** `node --test nativo/nucleo.test.js` (en `linux/`) → FAIL, no existe `../nucleo.node`.
- [ ] **Step 5: Implementar `Reproductor`** con `#[napi]`, sobre `nucleo::Reproductor` y `serde_json`.
- [ ] **Step 6:** `npm run nativo && node --test nativo/nucleo.test.js` → PASS.
- [ ] **Step 7: Ignorar** `/linux/node_modules`, `/linux/nativo/target`, `/linux/nucleo.node` y commit `"Compartir el núcleo con Node"`.

### Task 2: Reglas de navegación y de red

**Files:**
- Create: `linux/lib/navegacion.js`, `linux/lib/navegacion.test.js`

**Interfaces:**
- Produces: `esDeApple(url: string): boolean`, `puedeAbrirFuera(url: string): boolean`, `esFalloDeRed(codigo: number, esMarcoPrincipal: boolean): boolean`.

- [ ] **Step 1: Escribir las pruebas.** `esDeApple` con los mismos ocho casos de `app/src/navegacion.rs`, más `"no es una url"` → `false`. Y:

```js
assert.equal(puedeAbrirFuera("https://ejemplo.net/"), true);
assert.equal(puedeAbrirFuera("file:///etc/passwd"), false);
assert.equal(esFalloDeRed(-106, true), true);   // sin conexión
assert.equal(esFalloDeRed(-3, true), false);    // navegación cancelada
assert.equal(esFalloDeRed(-106, false), false);
```

- [ ] **Step 2:** `node --test lib/` → FAIL.
- [ ] **Step 3: Implementar** las tres funciones con `URL`.
- [ ] **Step 4:** `node --test lib/` → PASS. Commit `"Reglas de navegación para Linux"`.

### Task 3: Ventana con Apple Music

**Files:**
- Create: `linux/main.js`, `linux/preload.js`, `linux/lib/mensajes.js`, `linux/lib/mensajes.test.js`, `linux/sin-red.html`
- Modify: `linux/package.json` (`name: "anya"`, `main`, Electron en `devDependencies`, scripts `start`, `dev`, `test`)

**Interfaces:**
- Consumes: `Reproductor` (Task 1), `navegacion.js` (Task 2).
- Produces: `crearReceptor(reproductor, ponerTitulo): (urlDelMarco: string, esMarcoPrincipal: boolean, evento: object) => boolean` en `mensajes.js`.
- Produces: `crearVentana({ oculta }): BrowserWindow` en `main.js`.

- [ ] **Step 1: Escribir `mensajes.test.js`** con un reproductor falso: un evento desde `https://music.apple.com/us/new` en el marco principal llega y pone el título; desde `https://idmsa.apple.com/`, desde `https://ejemplo.net/` o desde un marco interior devuelve `false` y no llama a `aplicar`; si `aplicar` lanza, devuelve `false`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: Implementar `crearReceptor`.**
- [ ] **Step 4:** `npm test` → PASS (`npm test` = `node --test lib/ nativo/`).
- [ ] **Step 5: Instalar Electron:** `npm install && node node_modules/electron/install.js`.
- [ ] **Step 6: Escribir `preload.js`.** Con `contextIsolation` y `sandbox`: expone `__TAURI_INTERNALS__.invoke("evento", …)` solo en `music.apple.com` y ejecuta `puente.js` y `precarga.js` en el mundo de la página antes de sus scripts. El texto de ambos lo entrega `main.js`.
- [ ] **Step 7: Escribir `main.js`:** espera `components.whenReady()` (si falla, avisa y sigue); perfil en `~/.config/anya`, o en `../.perfil` con `--dev`; ventana de 1200×800 con el agente de usuario sin `Electron/…` ni `anya/…`; navegación y ventanas emergentes como en `app/src/main.rs`; `will-prevent-unload` permite salir; ante `esFalloDeRed`, carga `sin-red.html`, con un enlace «Reintentar» a `https://music.apple.com/`.
- [ ] **Step 8: Comprobar a mano** con `npm run dev`: carga la web; en la consola, `window.fetch.toString()` no contiene `[native code]` (la precarga entró) y no aparece «Anya no aceptó el mensaje»; con la sesión iniciada suena una canción y la barra de la ventana muestra «título · artista».
- [ ] **Step 9: Comprobar el orden:** un registro temporal confirma que `precarga.js` corre antes que el primer script de la web. Si no, inyectar con `Page.addScriptToEvaluateOnNewDocument` desde `webContents.debugger`.
- [ ] **Step 10: Comprobar sin red** con `--proxy-server=127.0.0.1:1` → se ve el aviso. Commit `"Abrir Apple Music en Linux"`.

### Task 4: Segundo plano, bandeja e instancia única

**Files:**
- Create: `linux/lib/ciclo.js`, `linux/lib/ciclo.test.js`, `linux/icono.png` (copia de `docs/assets/logo.png`), `linux/instalar.sh`
- Modify: `linux/main.js`

**Interfaces:**
- Consumes: `crearVentana` (Task 3).
- Produces: `crearCiclo(ventana, app): { mostrar(): void, salir(): void, alCerrar(evento): void }`.

- [ ] **Step 1: Escribir `ciclo.test.js`** con ventana y app falsas: `alCerrar` sin haber pedido salir llama a `preventDefault()` y `hide()`; tras `salir()` no llama a ninguno y `app.quit()` se llamó; `mostrar()` llama a `show()` y `focus()`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3: Implementar.** **Step 4:** `npm test` → PASS.
- [ ] **Step 5: Conectar en `main.js`:** `app.requestSingleInstanceLock()`; `second-instance` llama a `mostrar()`; bandeja con «Abrir Anya» y «Salir»; `Ctrl+Q` sale.
- [ ] **Step 6: Escribir `instalar.sh`:** compila el núcleo y crea `~/.local/share/applications/anya.desktop` apuntando a este repositorio, con `StartupWMClass=anya`.
- [ ] **Step 7: Comprobar a mano:** cerrar con `Super+W` mientras suena → sigue sonando; abrir Anya desde el lanzador → vuelve la misma pantalla; «Salir» y `Ctrl+Q` → `pgrep -f 'Projects/Anya/linux'` no devuelve nada; las teclas multimedia controlan la canción. Commit `"Dejar Anya en segundo plano"`.

### Task 5: Arranque con la sesión, opcional

**Files:**
- Create: `linux/lib/arranque.js`, `linux/lib/arranque.test.js`
- Modify: `linux/main.js`

**Interfaces:**
- Produces: `estaActivo(carpeta): boolean`, `activar(carpeta, comando: string): void`, `desactivar(carpeta): void`; el archivo es `<carpeta>/anya.desktop`.

- [ ] **Step 1: Escribir las pruebas** en un directorio temporal: al principio `false`; tras `activar`, `true` y el archivo contiene `Exec=<comando> --oculta`; tras `desactivar`, `false`; `desactivar` dos veces no falla.
- [ ] **Step 2:** FAIL. **Step 3: Implementar.** **Step 4:** PASS.
- [ ] **Step 5: Conectar:** casilla «Abrir al iniciar sesión» en la bandeja, sobre `~/.config/autostart`, apagada por defecto; `--oculta` crea la ventana sin mostrarla.
- [ ] **Step 6: Comprobar** que `systemd-xdg-autostart-generator` genera la unidad y, tras volver a iniciar sesión, que Anya está en la bandeja sin ventana. Commit `"Poder abrir Anya con la sesión"`.

### Task 6: Calentamiento (prueba y decisión) y documentación

**Files:**
- Modify: `README.md`, `docs/rapidez.md`, `docs/adr/0003-linux.md`; `linux/main.js` solo si la prueba lo justifica

- [ ] **Step 1: Medir** en una sonda desechable, fuera del repositorio: primer scroll de 6 s en Novedades, con la ventana oculta y recorrida antes, frente a sin recorrer. Tres arranques de cada uno; se anota el tiempo bloqueado (`longtask`).
- [ ] **Step 2: Decidir.** Se incorpora solo si la mediana baja al menos a la mitad y no molesta a una canción que esté sonando. Si no, se anota el resultado y se deja fuera.
- [ ] **Step 3: Documentar** en el README cómo instalar, ejecutar y probar en Linux, y en `rapidez.md` los números.
- [ ] **Step 4:** `cargo test --workspace`, `node --test app/src/puente.test.js app/src/precarga.test.js` y `npm test` en `linux/` → todo PASS. Commit `"Documentar Anya en Linux"`.
