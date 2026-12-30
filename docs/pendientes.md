# Pendientes

## Carga rápida y fluida de canciones

Patrick lo pidió el 2026-12-29: en el prototipo, una canción tarda unos segundos en empezar a sonar, con una conexión de 150 Mb y poca latencia.

Todavía no se sabe en qué se va ese tiempo. Es la etapa 2 del [diseño](adr/0002-arquitectura.md). Primero hay que medir, desde la pulsación hasta el sonido:

- la petición de la canción a Apple,
- la licencia DRM,
- la descarga del primer trozo de audio,
- la diferencia entre la primera canción y las siguientes,
- la misma canción en Edge, para separar lo que tarda la web de Apple de lo que añade Anya.

Después se decide qué optimizar.
