# Prompt: cargas y animaciones de Aulakipu

Dale a Aulakipu movimiento propio, inspirado en el kipu: cuando el sistema carga, se ve un kipu que se va anudando; cuando los datos tardan, se ve la silueta de lo que viene; y al usarlo, cada animación ayuda a entender qué cambió. Debe sentirse vivo y tranquilo, porque un profesor o una secretaria lo usa varias horas al día.

Trabaja en `C:\xampp\htdocs\TuColegio`. No toques `C:\xampp\htdocs\Tesis`. Usa los colores, letras y kipus del lienzo de Aulakipu.

## Paso 1: muéstrame antes de programar

Haz una página de prueba donde pueda ver y tocar cada animación en computadora y en celular, en tema claro y oscuro. Incluye un botón para repetir cada una y otro para verla en cámara lenta. Espera mi visto bueno antes de cambiar el sistema.

## Paso 2: las cinco situaciones de carga

| Situación | Qué se ve |
|---|---|
| Menos de 0.3 segundos | Nada. Un destello molesta más que esperar. |
| Se abre el sistema o una página completa | El **kipu cargando** |
| Ya hay página, faltan los datos | El **esqueleto** de esa pantalla |
| Pasaron 8 segundos | Lo mismo, más "Está tardando más de lo normal" y el botón "Reintentar" |
| Falló o no hay internet | El kipu quieto con una cuerda suelta, qué pasó y el botón "Reintentar" |

### El kipu cargando
- Una cuerda principal horizontal y cinco cuerdas colgantes de los colores de la marca.
- Las cuerdas bajan una tras otra y a cada una se le forma un nudo. Después los nudos se sueltan con suavidad y vuelve a empezar.
- Una vuelta completa dura cerca de 2.4 segundos. Sin rebotes, brillos ni giros.
- Tres tamaños: pantalla completa, dentro de una sección y pequeño para botones ("Guardando…"). En el pequeño basta una cuerda con tres nudos.
- Si se conoce el avance real, como al subir un archivo o importar un Excel, los nudos marcan ese avance. Nunca inventes un porcentaje.
- Reemplaza todos los círculos que giran hoy, empezando por `PageLoader.tsx`.
- Debe verse desde el primer instante, antes de que cargue el resto de la app: va dibujado dentro de `index.html`.

### Los esqueletos
- Cada uno copia la forma real de su pantalla: tabla, tarjetas, ficha del alumno, horario, formulario y gráfico. Nada de un solo bloque gris para todo.
- Al llegar los datos nada salta de lugar: el esqueleto mide lo mismo que el contenido.
- El movimiento es un cambio suave de tono, no una franja brillante que cruza la pantalla.
- Donde el diseño lleva un kipu, su esqueleto son las cuerdas sin nudos.
- Al actualizar datos que ya se ven, se quedan en pantalla. No vuelvas al esqueleto.

## Paso 3: animaciones al usar el sistema

| Momento | Animación | Duración |
|---|---|---|
| Cambiar de página | El contenido nuevo aparece con un fundido corto | 150 ms |
| Abrir una ventana | Sube un poco y aparece; en celular sale desde abajo | 200 ms |
| Cerrar una ventana | Lo mismo al revés, más rápido | 150 ms |
| Cambiar de pestaña | La marca se desliza hasta la nueva pestaña | 180 ms |
| Abrir un grupo del menú | Se despliega y la flecha gira | 180 ms |
| Tocar un botón | Se hunde apenas | 100 ms |
| Marcar asistencia | Se forma el nudo de ese alumno en el kipu | 250 ms |
| Guardar algo | Se ajusta un nudo y aparece la confirmación | 300 ms |
| Agregar o quitar una fila | La fila entra o se va, y las demás se acomodan | 200 ms |

### Al deslizar
- **Bajar por la página:** los kipus y gráficos se dibujan la primera vez que aparecen, una sola vez. Las tablas, los textos y los formularios salen de inmediato.
- **La cabecera en celular:** se encoge al bajar y vuelve al subir.
- **Deslizar el dedo a los lados:** pasa de un día a otro en el horario y de un hijo a otro en la vista del apoderado. Siempre hay también un botón que hace lo mismo.
- **Jalar hacia abajo en el celular:** actualiza la pantalla y las cuerdas del kipu se estiran con el dedo.

## Límites para que no canse

1. Como máximo una animación llamativa por pantalla.
2. Nada se mueve solo mientras alguien lee o escribe. Solo las cargas se repiten.
3. Ninguna animación hace esperar: se puede tocar, escribir o cerrar antes de que termine.
4. Nada de rebotes, paralaje, partículas, confeti ni textos que aparecen letra por letra.
5. Pasar lista y poner notas son tareas repetidas: ahí todo dura 150 ms o menos, salvo el nudo, que no bloquea al siguiente alumno.
6. Si la persona pidió menos movimiento en su equipo, todo aparece sin moverse y el kipu de carga queda fijo con el texto "Cargando".

## Cómo hacerlo

- Usa CSS y SVG, sin instalar librerías. Anima solo posición, tamaño visual y transparencia para que vaya fluido en celulares económicos.
- Reúne duraciones y curvas en un solo lugar de `index.css`. No las escribas sueltas en cada pantalla.
- Crea pocas piezas y úsalas en todo el sistema: `KipuCargando`, los esqueletos y un aviso de error con "Reintentar".
- Los lectores de pantalla deben anunciar "Cargando" una sola vez, no por cada bloque.

## Listo cuando

- No queda ningún círculo girando ni un bloque gris genérico.
- Lo probaste con internet lento, sin internet y con el servidor apagado.
- Funciona en celular y computadora, en tema claro y oscuro, y con movimiento reducido.
- Nada salta de lugar al terminar de cargar.
- Siguen pasando todas las pruebas del sistema.
- Me muestras un video corto o capturas de cada animación, y me dices qué no pudiste comprobar.
