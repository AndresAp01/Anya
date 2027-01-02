const { test } = require("node:test");
const assert = require("node:assert/strict");
const { crearCiclo } = require("./ciclo");

function montar() {
  const hecho = [];
  const ventana = { show: () => hecho.push("show"), focus: () => hecho.push("focus"), hide: () => hecho.push("hide"), isMinimized: () => false };
  const app = { quit: () => hecho.push("quit") };
  const cierre = { preventDefault: () => hecho.push("preventDefault") };
  return { hecho, cierre, ciclo: crearCiclo(ventana, app) };
}

test("cerrar la ventana solo la oculta", () => {
  const { hecho, cierre, ciclo } = montar();
  ciclo.alCerrar(cierre);
  assert.deepEqual(hecho, ["preventDefault", "hide"]);
});

test("salir cierra de verdad", () => {
  const { hecho, cierre, ciclo } = montar();
  ciclo.salir();
  ciclo.alCerrar(cierre);
  assert.deepEqual(hecho, ["quit"]);
});

test("mostrar trae la ventana al frente", () => {
  const { hecho, ciclo } = montar();
  ciclo.mostrar();
  assert.deepEqual(hecho, ["show", "focus"]);
});

test("si el sistema pide salir, el cierre no se bloquea", () => {
  const { hecho, cierre, ciclo } = montar();
  ciclo.prepararSalida();
  ciclo.alCerrar(cierre);
  assert.deepEqual(hecho, []);
});
