// Pone el tema de Anya en la web de Apple Music. Recibe de Rust el CSS ya hecho (`hoja.rs`) y
// solo añade o quita esa hoja de estilos. El primero llega en `__anyaCss`, antes que este archivo.
(() => {
  if (window.top !== window || location.hostname !== "music.apple.com") return;

  const avisar = (orden) => window.__TAURI_INTERNALS__.invoke(orden)
    .catch((e) => console.error("Anya no aceptó la orden", orden, e));

  const hoja = new CSSStyleSheet();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, hoja];
  let actual = null;
  let compatible = true;

  // `null` deja la web como la hace Apple.
  const poner = (css) => {
    actual = css;
    hoja.replaceSync(compatible && css ? css : "");
  };
  window.__anyaTema = poner;
  poner(window.__anyaCss ?? null);

  // Si Apple cambia los nombres de sus colores, un tema a medias se leería mal: se quita.
  addEventListener("load", () => {
    if (!document.styleSheets.length) return; // la página no cargó bien
    hoja.disabled = true;
    const estilo = getComputedStyle(document.documentElement);
    compatible = ["--pageBG", "--systemPrimary", "--keyColor"]
      .every((nombre) => estilo.getPropertyValue(nombre).trim());
    hoja.disabled = false;
    if (compatible) return;
    const habiaTema = !!actual;
    poner(actual);
    if (habiaTema) avisar("tema_incompatible");
  });

  addEventListener("keydown", (e) => {
    if (!e.ctrlKey || !e.shiftKey || e.altKey || e.code !== "KeyT") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!e.repeat) avisar("abrir_temas");
  }, true);
})();
