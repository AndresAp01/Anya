# Pendientes

## Carga de canciones: lo que queda

Patrick pidió el 2026-12-29 que las canciones carguen rápido. Se midió y se redujo el 2026-12-30: los datos están en [rapidez.md](rapidez.md). Quedan dos esperas que Anya no puede quitar sin hacer peticiones propias con la sesión del usuario, algo que [el diseño](adr/0002-arquitectura.md) descarta:

- **Listas de la biblioteca.** La web pide las canciones de 100 en 100, una página tras otra, antes de sonar. Con una lista de 202 canciones son unos 1,3 s.
- **Permiso de la primera canción.** Se podría pedir al pasar el ratón por encima en lugar de al pulsar: unos 0,3 s menos, a cambio de pedir a Apple canciones que quizá nadie ponga.

## Electron

Al publicar la 0.1.0, castLabs no tenía una versión estable más nueva que la 45.5.0+wvcus y el Electron oficial iba en la 45.8.3, con arreglos de Chromium y V8. Subir en cuanto salga y publicar una versión nueva.
