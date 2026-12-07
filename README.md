# Block Blast Math

Juego web en español para practicar matemáticas de primaria con un puzle de bloques y un reactor inspirado en la consola del Laboratorio Stark de Hugo.

## Jugar en local

Desde la raíz del repositorio, ejecuta `python3 -m http.server 3000` y abre `http://localhost:3000`. La aplicación funciona como un sitio estático, sin dependencias de ejecución ni cuenta. Si publicas los archivos en un servicio estático, conserva su estructura de directorios.

## Reglas

- El tablero es de 8 × 8. Arrastra una pieza para verla elevarse y encajar en la cuadrícula, o selecciónala y toca su casilla de anclaje. En una pantalla táctil, la pieza vuela por encima del dedo. Con teclado, usa Tab y Enter para seleccionar, las flechas para navegar y Enter para colocar.
- Completa filas o columnas para liberar espacio. Junta una operación y su resultado por un lado para detonar el reactor. Una pieza que cabe y no conecta queda en el tablero.
- Una racha de 1, 2, 3 o 4 conexiones activa Básica, Bomba, Láser o Superblast. Un turno sin conexiones reinicia la racha. Una conexión doble que inicia una racha otorga 1.200 puntos de bonificación, además de los puntos por colocar la pieza.
- La demostración guiada reproduce la conexión de 56 y 24 con una sola pieza. Una partida normal ejecuta toda la secuencia automáticamente.

| Nivel | Casillas matemáticas, objetivo aproximado | Tablas de multiplicar | Conexiones por turno |
| --- | ---: | --- | ---: |
| Inicial | 15 % | 1, 2, 5 y 10 | 1 |
| Avanzado | 25 % | 1 a 10 | 2 |
| Experto | 35 % | 1 a 10, mezcladas con divisiones y operaciones incompletas | 3 |

El nivel predeterminado es Avanzado. Inicial tiene ayudas visuales activadas. Se pueden cambiar en cualquier nivel. Las ayudas solo muestran la posición de la pieza y si cabe. El generador analiza las colocaciones posibles y busca resultados que se puedan conectar, incluidas conexiones múltiples cuando la geometría lo permite.

La partida, el récord por nivel, las preferencias y los datos de práctica se guardan en el navegador. El generador da más peso a temas y operaciones que se eliminan del tablero sin conectar.

La paleta y las tipografías siguen la [guía del Laboratorio Stark](https://github.com/spidey000/H2O_estudio_oai/blob/main/docs/design/STYLE_GUIDE.md). Las licencias de Inter y Barlow Condensed están en `assets/`.
