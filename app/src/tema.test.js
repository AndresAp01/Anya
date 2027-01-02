// Ejecutar con: node --test app/src/tema.test.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const TEMA = fs.readFileSync(path.join(__dirname, "tema.js"), "utf8");
const COLORES = { "--pageBG": "#fff", "--systemPrimary": "#000", "--keyColor": "#f00" };

function abrir({ inicial, host = "music.apple.com", colores = COLORES } = {}) {
  const ordenes = [];
  const oyentes = {};
  const documento = { adoptedStyleSheets: [], styleSheets: [{}], documentElement: {} };
  const ventana = {
    location: { hostname: host }, document: documento, console,
    CSSStyleSheet: class { texto = ""; replaceSync(css) { this.texto = css; } },
    getComputedStyle: () => ({ getPropertyValue: (n) => colores[n] ?? "" }),
    addEventListener: (nombre, f) => { oyentes[nombre] = f; },
    __TAURI_INTERNALS__: { invoke: (o) => { ordenes.push(o); return Promise.resolve(); } },
  };
  if (inicial !== undefined) ventana.__anyaCss = inicial;
  ventana.window = ventana.top = ventana;
  vm.runInNewContext(TEMA, ventana);
  const tecla = (datos) => {
    let evitada = false;
    oyentes.keydown({
      ctrlKey: true, shiftKey: true, altKey: false, code: "KeyT", repeat: false,
      preventDefault: () => { evitada = true; }, stopImmediatePropagation() {}, ...datos,
    });
    return evitada;
  };
  return { ventana, ordenes, oyentes, tecla, css: () => documento.adoptedStyleSheets[0]?.texto };
}

test("pone el tema inicial, lo cambia y lo quita", () => {
  const p = abrir({ inicial: "a{}" });
  assert.equal(p.css(), "a{}");
  p.ventana.__anyaTema("b{}");
  assert.equal(p.css(), "b{}");
  p.ventana.__anyaTema(null);
  assert.equal(p.css(), "");
});

test("sin tema deja la web como la hace Apple", () => {
  assert.equal(abrir().css(), "");
  assert.equal(abrir({ inicial: null }).css(), "");
});

test("no toca otras páginas", () => {
  const p = abrir({ inicial: "a{}", host: "idmsa.apple.com" });
  assert.equal(p.css(), undefined);
  assert.deepEqual(p.oyentes, {});
});

test("conserva el tema si la web sigue teniendo sus colores", () => {
  const p = abrir({ inicial: "a{}" });
  p.oyentes.load();
  assert.equal(p.css(), "a{}");
  assert.deepEqual(p.ordenes, []);
});

test("si Apple cambia sus colores, quita el tema y avisa", () => {
  const p = abrir({ inicial: "a{}", colores: { ...COLORES, "--pageBG": "" } });
  p.oyentes.load();
  assert.equal(p.css(), "");
  assert.deepEqual(p.ordenes, ["tema_incompatible"]);
  p.ventana.__anyaTema("b{}");
  assert.equal(p.css(), "");
});

test("Ctrl+Shift+T abre los temas una sola vez", () => {
  const p = abrir();
  assert.equal(p.tecla(), true);
  p.tecla({ repeat: true });
  assert.equal(p.tecla({ shiftKey: false }), false);
  assert.deepEqual(p.ordenes, ["abrir_temas"]);
});
