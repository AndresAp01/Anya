Crea un tema de colores para Anya, una aplicación de música.

Un tema es un texto TOML con estas cinco líneas:

```toml
name = "Nombre corto"
mode = "dark"
background = "#1a1b26"
foreground = "#c0caf5"
accent = "#7aa2f7"
```

- `mode` es "dark" o "light", según el fondo.
- `background` es el fondo de toda la ventana.
- `foreground` es el texto. Debe leerse bien sobre el fondo: contraste de 7 a 1 o más.
- `accent` es el color de iconos y botones. Que destaque: contraste de 4 a 1 o más.
- Los colores se escriben solo como #rrggbb. No se admite CSS, imágenes ni otros datos.
