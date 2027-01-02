const { test } = require("node:test");
const assert = require("node:assert/strict");
const { leerColores, POR_DEFECTO } = require("./tema");

test("toma fondo, texto y acento de colors.toml", () => {
  const toml = '# x\nmode = "dark"\naccent = "#0A84FF"   # azul\ndark_background = "#171717"\nbackground = "#1E1E1E"\ndark_foreground = "#98989D"\nforeground = "#E5E5E7"\n';
  assert.deepEqual(leerColores(toml), { fondo: "#1E1E1E", texto: "#E5E5E7", acento: "#0A84FF", "sobre-acento": "#ffffff" });
});

test("lo que falte o no sea un color queda por defecto", () => {
  assert.deepEqual(leerColores('background = "url(x)"\naccent = "#abc"'), { ...POR_DEFECTO, acento: "#abc", "sobre-acento": "#000000" });
  assert.deepEqual(leerColores(""), { ...POR_DEFECTO, "sobre-acento": "#ffffff" });
});

test("elige el color del icono que se lee sobre el acento", () => {
  assert.equal(leerColores('accent = "#ffd60a"')["sobre-acento"], "#000000");
  assert.equal(leerColores('accent = "#123"')["sobre-acento"], "#ffffff");
});
