const { test } = require("node:test");
const assert = require("node:assert/strict");
const { esDeApple, puedeAbrirFuera, esFalloDeRed, permisoConcedido, copiarEnlace } = require("./navegacion");

test("solo acepta dominios de Apple por https", () => {
  const casos = [
    ["https://music.apple.com/us/new", true],
    ["https://idmsa.apple.com/", true],
    ["https://apple.com/", true],
    ["http://music.apple.com/", false],
    ["https://apple.com.ejemplo.net/", false],
    ["https://pineapple.com/", false],
    ["https://ejemplo.net/?u=music.apple.com", false],
    ["file:///C:/Windows", false],
    ["no es una url", false],
  ];
  for (const [url, esperado] of casos) assert.equal(esDeApple(url), esperado, url);
});

test("fuera solo se abren páginas web", () => {
  assert.equal(puedeAbrirFuera("https://ejemplo.net/"), true);
  assert.equal(puedeAbrirFuera("file:///etc/passwd"), false);
  assert.equal(puedeAbrirFuera("no es una url"), false);
});

test("distingue un fallo de red", () => {
  assert.equal(esFalloDeRed(-106, true), true); // sin conexión
  assert.equal(esFalloDeRed(-3, true), false); // navegación cancelada
  assert.equal(esFalloDeRed(-106, false), false);
});

test("la web solo recibe los permisos que necesita", () => {
  assert.equal(permisoConcedido("mediaKeySystem", "https://music.apple.com/"), true);
  assert.equal(permisoConcedido("fullscreen", "https://music.apple.com/"), true);
  assert.equal(permisoConcedido("geolocation", "https://music.apple.com/"), false);
  assert.equal(permisoConcedido("media", "https://music.apple.com/"), false);
  assert.equal(permisoConcedido("mediaKeySystem", "https://ejemplo.net/"), false);
});

test("la web puede copiar al portapapeles, pero no leerlo", () => {
  assert.equal(permisoConcedido("clipboard-sanitized-write", "https://music.apple.com/"), true);
  assert.equal(permisoConcedido("clipboard-read", "https://music.apple.com/"), false);
  assert.equal(permisoConcedido("clipboard-sanitized-write", "https://ejemplo.net/"), false);
});

test("solo copia enlaces de Apple", () => {
  const copiados = [];
  const portapapeles = { writeText: (t) => copiados.push(t) };
  assert.equal(copiarEnlace({ pista: { url: "https://music.apple.com/x" } }, portapapeles), true);
  for (const estado of [{ pista: null }, { pista: {} }, { pista: { url: "https://ejemplo.net/" } }]) {
    assert.equal(copiarEnlace(estado, portapapeles), false);
  }
  assert.deepEqual(copiados, ["https://music.apple.com/x"]);
});

test("el enlace copiado va normalizado, sin saltos de línea", () => {
  let copiado;
  require("./navegacion").copiarEnlace({ pista: { url: "https://music.apple.com/\n;id" } }, { writeText: (t) => { copiado = t; } });
  assert.equal(copiado, "https://music.apple.com/;id");
});
