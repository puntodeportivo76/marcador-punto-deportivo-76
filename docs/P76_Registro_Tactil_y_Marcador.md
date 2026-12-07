# Registro táctil y marcador

Requisitos acordados para la siguiente implementación en Desarrollo.

- Renombrar Puntos y Faltas a Registro. Mantener Estadísticas para totales y Crónica para historial y correcciones.
- Mostrar arriba el marcador compacto con tanteo, período, reloj y faltas. Debajo, Local/Visita, dorsales grandes y nombre de la jugadora seleccionada. Conservar el dorsal para acciones consecutivas. Dorsales a la izquierda en horizontal y arriba en vertical. Cuando esté disponible el quinteto, mostrar primero las cinco en cancha y dejar acceso a la banca.
- Acciones en dos toques: dorsal y +1, +2, +3, falta personal, rebote ofensivo, rebote defensivo o asistencia. Mantener su posición estable.
- Más acciones: técnica, antideportiva, descalificante, robo, pérdida, bloqueo, tiro fallado, falta recibida y cambio. Confirmar jugadora y sanción en faltas especiales. En cambios, registrar quién sale y quién entra.
- Mostrar la última jugada confirmada con dorsal, acción, período y reloj. Dejar Deshacer al alcance. Conservar el original anulado y registrar al operador.
- El tanteo y las faltas colectivas que correspondan se sincronizan con ambos marcadores. Puntos y evento se guardan en la misma operación. Las demás jugadas actualizan estadísticas y Crónica. La última jugada del tablero público es una línea inferior opcional que conserva visibles el tanteo y los relojes.
- Crónica muestra equipo, dorsal, acción, período, reloj y marcador resultante cuando corresponda. Una operación repetida no duplica la jugada.

## Aceptación

1. Con 24–19, registrar rebote defensivo de la #26. Se registra el rebote y se mantiene el tanteo.
2. Pulsar +2 con la #26 aún seleccionada. Ambos marcadores muestran 26–19 y Crónica contiene un solo doble.
3. Pulsar Deshacer. El doble queda anulado con operador, el rebote sigue vigente y ambos marcadores vuelven a 24–19.
4. Validar falta personal, técnica y sus efectos; probar pantalla vertical y horizontal; comprobar historial tras cerrar el partido y opción Última jugada.
5. Cada despliegue en Desarrollo se entrega con el script completo de PowerShell.
