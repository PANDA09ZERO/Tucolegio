# Prompt: diseño completo de la plataforma Aulakipu

Diseña **todas las pantallas que el sistema TuColegio ya tiene hoy**, con la marca Aulakipu, en computadora y en celular. No quiero una muestra ni una idea general: quiero ver cada función que ya existe, con sus botones, filtros, formularios y tablas.

## Reglas principales

1. **Diseña solo lo que existe.** Antes de cada pantalla, abre su código en `frontend/src/pages` y copia sus campos, filtros, columnas, estados y botones. Si se te ocurre una mejora, ponla en una página aparte llamada "Ideas", nunca mezclada.
2. **No quites nada.** Puedes reordenar y simplificar, pero cada función actual debe seguir teniendo un lugar visible.
3. **Cada rol ve solo lo suyo.** Respeta los menús y permisos de la lista de abajo.
4. **Mejora los botones y la distribución.** Una sola acción principal por pantalla, siempre en el mismo sitio (arriba a la derecha en computadora, abajo al alcance del pulgar en celular). Las secundarias van con menos peso, y borrar o anular nunca al lado de la principal. Cada botón dice qué hace ("Registrar pago", no "Aceptar"). Lo que más se consulta va primero. Al entregar, anota qué cambió de lugar y por qué.
5. **Datos de ejemplo coherentes.** Usa los mismos alumnos, grados, notas y fechas en todas las pantallas. Ningún dato real de personas.

## Marca

- **Aulakipu** es el producto. El colegio va primero: escudo y nombre de "Ciencias e Ingeniería". La marca aparece pequeña: "Funciona con aulakipu".
- Colores: cochinilla `#9c1c3b`, vino `#6d1029`, celeste `#a9dcea`, petróleo `#176b84`, rosa claro `#fff4ef`, amarillo `#ffc46b` solo para tardanzas y advertencias. Fondo de trabajo blanco.
- Letras: Outfit para títulos, Atkinson Hyperlegible Next para el resto.
- Sello propio: cuerdas y nudos de kipu que muestran datos (un nudo es un alumno, un día o una nota). Úsalo donde ayude a leer, no como adorno en todas las pantallas. Las tablas largas siguen siendo tablas.
- Los kipus van **detallados**, como los reales: cordón principal trenzado, cuerdas torcidas amarradas con su lazo, puntas deshilachadas, cuerdas secundarias y los tres nudos (simple, en ocho y largo). Las notas se anudan como contaban los incas: arriba las decenas con nudos simples, abajo las unidades con un nudo largo de tantas vueltas como el número. Siempre con el número escrito al lado.
- Parte de los diseños ya hechos en la página "Plataforma Aulakipu" del lienzo y corrige lo que muestren y el sistema no tenga.

## Dispositivos

- **Computadora:** 1440 x 900, con menú lateral.
- **Celular:** 390 x 844, con barra inferior según el rol. Las tablas se vuelven tarjetas que se abren para ver el detalle. Botones de 44 px como mínimo.
- **Tablet:** 1180 x 820, solo para lo que el docente usa en clase: asistencia y libro de notas.
- El sistema tiene **tema claro y oscuro**: muestra el oscuro en el inicio de cada rol, una tabla y un formulario.

## Pantallas

### A. Entrada y elementos comunes

1. **Ingreso:** correo o usuario, contraseña con mostrar u ocultar, error de acceso y enlace a la galería.
2. **Cambio de contraseña obligatorio** en el primer ingreso.
3. **Galería pública:** niveles educativos, valores, fotos y visor con anterior y siguiente.
4. **Estructura general:** menú lateral con grupos que se abren, cabecera con periodo, avisos sin leer, calendario, tema claro u oscuro y perfil; en celular, barra inferior.
5. **Módulos:** buscador de módulos, periodo académico que se aplica a todo el sistema (vigente o histórico de solo consulta) e instalación de la app en el celular.
6. **Mi perfil:** datos personales, información institucional y cambio de contraseña.
7. **Notificaciones personales:** lista, filtros, leída o no leída, conversación con respuestas.
8. **Servicio suspendido temporalmente.**
9. **Piezas repetidas:** tabla con páginas, ventana de formulario, confirmación, credenciales creadas (usuario y contraseña temporal), búsqueda de DNI en RENIEC, y los estados cargando, vacío, error con "Reintentar" y sin permiso.

### B. Administrador

**Inicio**

10. **Panel:** alumnos, profesores, matrículas y cursos; rendimiento por grado; asistencia; alertas por riesgo; inscripciones por curso; actividad reciente y accesos rápidos. El panel "Tareas Pendientes" del código está siempre vacío: va en "Ideas".

**Institución**

11. **Alumnos:** búsqueda, con o sin matrícula en el periodo, crear, editar y rematricular con inscripción automática a los cursos del grado.
12. **Detalle del alumno:** datos, matrículas y cursos, calificaciones, asistencia, incidencias y trámites.
13. **Profesores:** búsqueda, crear, editar y desactivar; especialidad, título y fecha de ingreso.
14. **Detalle del profesor:** cursos por periodo y grado, y sus alumnos.
15. **Apoderados:** crear, editar, eliminar, vincular y quitar alumnos, y parentesco.
16. **Exalumnos:** lista, registrar uno y editar su historial previo (egresado, retirado o trasladado).
17. **Importar exalumnos desde Excel:** descargar plantilla, elegir archivo, revisar errores y advertencias por fila, importar.
18. **Trámites y certificados:** traslado, certificado de estudios, constancias de estudios, matrícula y conducta, y otros. Estados: solicitado, en proceso, listo, entregado y anulado. Nuevo trámite, adjuntar documento.
19. **Constancia lista para imprimir**, con texto que se puede corregir antes.

**Académico**

20. **Cursos y ofertas:** filtros por nivel y grado, favoritos, crear, editar y eliminar.
21. **Detalle de una oferta:** alumnos inscritos, asignar y quitar alumnos, profesores, y accesos a asistencia y notas.
22. **Estructura académica:** grados, cursos y profesores de cada periodo; agregar, quitar y clonar desde otro periodo.
23. **Horarios:** semana completa, filtros, crear, editar y eliminar bloques con docente, aula y hora.
24. **Periodos:** crear, editar, activar y eliminar.
25. **Detalle del periodo:** resumen y secciones de grados, cursos, matrículas, pagos, horarios, notas y asistencia.
26. **Matrículas:** totales por estado, nueva matrícula, editar y eliminar.

**Día a día**

27. **Calificaciones:** elegir curso y abrir el libro.
28. **Libro de calificaciones:** evaluaciones (práctica, parcial, final, tarea), nueva evaluación, notas de todos los alumnos, promedio e historial.
29. **Asistencia:** elegir curso, registrar presente, ausente, tardanza con minutos o justificado, observación e historial.
30. **Calendario:** vistas de día y mes, filtro por periodo, clases y eventos; crear y eliminar evento (institucional, feriado, reunión, otro).
31. **Alertas académicas:** riesgo alto, medio y bajo por faltas, tardanzas, notas y conducta; recomendación, atender, resolver y reabrir.
32. **Incidencias de conducta:** filtros, registrar y editar, gravedad, lugar, medida tomada, seguimiento, cierre con resolución y reapertura.

**Documentos**

33. **Archivos:** buscar, filtrar, subir, ver, descargar y archivar; administrar categorías.
34. **Expediente del alumno:** libreta, historial académico, asistencia, ficha, apoderados y archivos.
35. **Libreta de notas:** resultados automáticos, reglas por grado (numérica o AD, A, B, C; recuperaciones), vista preliminar y emisión definitiva.
36. **Libreta para imprimir**, en formato de Informe de Progreso.
37. **Formularios:** crear con distintos tipos de campo, borrador, publicado, archivado y ver respuestas.

**Gestión**

38. **Pagos:** pestañas de matrícula, mensualidades y sueldos; filtros, resumen, alumnos con deuda, registrar, editar, confirmar pago y eliminar.
39. **Reportes:** rendimiento, asistencia, alumnos en riesgo y documentos.
40. **Centro de notificaciones:** enviar a una persona o a un rol completo, tipo, prioridad, respuestas y eliminar varias.
41. **Usuarios:** filtros por rol, crear, editar y desactivar cuentas.

### C. Superadministrador

42. **Control del sistema:** confirmar identidad, suspender y reactivar, respaldos (crear, descargar y recuperar) y auditoría.

### D. Profesor

43. **Mi panel:** cursos y grupos, próximas evaluaciones, horarios y avisos.
44. **Mis alumnos** y su detalle.
45. **Mis cursos** y detalle de cada oferta.
46. **Calificaciones:** su libro de notas, también en tablet.
47. **Asistencia:** pasar lista, también en tablet.
48. **Mis horarios, periodos y calendario.**
49. **Apoderados de mis alumnos**, con correo y teléfono.
50. **Alertas e incidencias** de sus alumnos. Cambiar el estado de una incidencia solo le toca a administración.

### E. Alumno

51. **Mi panel:** matrícula, próximas evaluaciones, avisos y mensualidades pendientes.
52. **Mis cursos** y detalle del curso: evaluaciones, notas, asistencia y horario.
53. **Mis calificaciones.**
54. **Mi asistencia**, con minutos de tardanza y observaciones.
55. **Mis horarios** y calendario.
56. **Mis pagos:** solo consulta, por mes, año y estado.
57. **Mis alertas.**

### F. Apoderado

58. **Estudiantes a mi cargo:** una ficha por hijo con cursos, calificaciones e inasistencias.
59. **Detalle del estudiante:** Resumen, Cursos y horarios, Calificaciones, Asistencia y Conducta, con elección de periodo.
60. **Mis notificaciones**, con respuesta al colegio.

El apoderado hoy **no** tiene pagos ni descarga de libreta. No los dibujes en su pantalla; van en "Ideas".

## Cómo entregarlo

- En el mismo lienzo de Aulakipu, con una página por grupo: Comunes, Administrador, Superadministrador, Profesor, Alumno, Apoderado e Ideas.
- Cada pantalla en computadora y, al lado, su versión de celular. Ponle el número y el nombre de esta lista.
- Dibuja también las ventanas importantes: crear, editar, confirmar y ver detalle.
- Que se puedan probar el ingreso, pasar lista, poner notas, el horario, los pagos y registrar una incidencia.
- Avanza por grupos y muéstrame cada uno al terminarlo, en este orden: Comunes, Apoderado, Alumno, Profesor, Administrador, Superadministrador.

## Antes de decir que está listo

- Presenta una tabla con los 60 puntos: hecho en computadora, hecho en celular y qué falta.
- Compara esa tabla con las rutas de `frontend/src/App.tsx` y los menús de `frontend/src/components/layout/navigation.ts`.
- Revisa que ningún texto se corte, que nada se desborde en celular y que todo se lea bien en tema claro y oscuro.
- No cambies el código del sistema todavía: primero apruebo los diseños.

## Avance

- Los 60 puntos están en el lienzo: todas las rutas de `App.tsx` y las opciones de `navigation.ts` tienen pantalla.
- El punto 9 está solo en computadora. Los puntos 19, 35 y 36 son ventanas u hojas dentro de otra pantalla.
- Las ideas que el sistema todavía no hace están aparte, en la página Ideas.
- Falta: pasar el diseño al código.
