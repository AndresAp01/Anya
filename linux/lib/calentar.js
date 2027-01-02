// Con la ventana oculta, recorre la página de inicio para que la web construya sus secciones
// antes de que se miren (resultados en docs/rapidez.md). `recorrer` se ejecuta dentro de la
// página, así que no puede usar nada de fuera.

async function recorrer(doc, esperar, parar) {
  const zona = doc.querySelector("#scrollable-page");
  if (!zona) return;
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (let y = 0; y < zona.scrollHeight && !parar(); y += zona.clientHeight) {
      zona.scrollTop = y;
      await esperar(300);
    }
  }
  zona.scrollTop = 0;
}

// Espera a que la web termine de montar la página antes de recorrerla.
const guion = `(async () => {
  const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
  await esperar(6000);
  await (${recorrer})(document, esperar, () => window.__anyaAbierta === true);
})()`;

module.exports = { recorrer, guion };
