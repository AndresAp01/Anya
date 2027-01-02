# Rapidez al poner canciones

Medido el 2026-12-30 en el PC de Patrick (Windows 11, 150 Mb), con su cuenta, desde la pulsación hasta que el audio avanza. Mediana de 5 arranques por versión, con canciones distintas y una sola ventana abierta.

| | Antes | Ahora |
|---|---|---|
| Primera canción tras abrir Anya | 2,3 s (de 2,2 a 2,4) | 1,1 s (de 0,8 a 1,5) |
| Siguiente canción | 0,55 s (de 0,50 a 0,79) | 0,35 s (de 0,30 a 0,44) |

## Qué hace `app/src/precarga.js`

- **Enciende el DRM al cargar la página.** La web lo dejaba para la primera pulsación y era la mayor espera: cerca de 1 s. Se genera una petición de licencia para una clave inventada, que no sale del PC.
- **Conecta antes con los servidores de audio.** Abrir una conexión nueva cuesta entre 60 y 220 ms. Se conecta al mover el ratón por la página, sin enviar datos de ninguna canción.
- **Pide antes el certificado de Widevine.** Es público y el mismo para todas las canciones. Ahorra una consulta de 0,1 a 0,3 s, aunque en el tiempo total la mejora no se distingue de la variación normal.
- **No repite permisos.** Al pasar de canción, la web volvía a pedir el permiso de una que ya tenía preparada. Anya le devuelve esa respuesta durante 10 minutos. Los rechazos no se guardan.

La licencia para descifrar cada canción se sigue pidiendo a Apple siempre. Anya no lee el token ni guarda nada en disco. Si algo de esto falla, la web hace lo mismo que antes.

## Qué queda

De los 1,1 s, casi todo son consultas a Apple que dependen una de otra: el álbum (0,3 s), el permiso (0,3 s) y la licencia (0,25 s).

No se comparó con Edge porque habría que iniciar sesión también allí. WebView2 usa el mismo motor, y la espera del DRM viene de la web de Apple y no de Anya.

## Cómo repetirlo

Abrir una sola ventana, comprobar que no queda ningún proceso `msedgewebview2` de Anya de la prueba anterior y usar canciones que no hayan sonado ese día. Las ventanas que quedan abiertas comparten el DRM ya encendido y falsean los tiempos.

## Linux: tirones al hacer scroll

Medido el 2027-01-02 (RTX 3060, 200 Hz, sin sesión), en un scroll automático de 6 s por Novedades. Se anota el tiempo que la página estuvo bloqueada; mediana de 3 arranques.

| | Tiempo bloqueado |
|---|---|
| Primera vez | 4,3 s |
| Con la página recorrida antes, con la ventana oculta | 0,55 s (de 0,4 a 3,2) |

El tiempo se va en que la web construye las secciones, no en descargarlas ni en la gráfica. Por eso, al arrancar oculta, Anya recorre la página de inicio (`linux/lib/calentar.js`). Las demás secciones no se calientan.

Repetido el mismo día con la sesión iniciada, en la página de inicio (3 arranques):

| | Tiempo bloqueado |
|---|---|
| Sin recorrer antes | 4,7 s (de 4,6 a 5,5) |
| Recorrida antes | 1,7 s (de 0,6 a 5,5) |

Con sesión ayuda, pero no siempre: en uno de los tres arranques no mejoró. No sabemos por qué.
