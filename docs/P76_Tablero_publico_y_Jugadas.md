# Tablero público y Jugadas

Punto Deportivo 76. Requisitos de Desarrollo. El tablero reproduce la vista pequeña de Partido y la pestaña Jugadas pertenece al control autorizado.

| Código | Requisito | Aceptación |
| --- | --- | --- |
| TAB-01 | Abrir y compartir el tablero público desde Partido | El enlace abre en otra pantalla y deja el control disponible. |
| TAB-02 | Mostrar en grande la distribución del marcador pequeño | Se ven equipos, escudos, puntajes, período, reloj principal, 24/14, faltas, tiempos fuera y flecha. La vista admite pantalla completa y carece de controles de partido. |
| TAB-03 | Calcular las cuentas regresivas localmente con referencia compartida | Durante un minuto sin acciones ni vencimientos, ninguna pantalla escribe por cada segundo. Al pausar, ambas muestran el mismo valor. |
| TAB-04 | Recuperar el estado al ingresar tarde o reconectar | El visor indica desconexión. Al recuperar red, muestra el período, marcador y reloj vigentes. |
| TAB-05 | Mantener la vista pública de solo lectura | La pantalla pública se suscribe a los datos del marcador y carece de operaciones de escritura. Los permisos de Firebase reservan la operación al control autorizado. |
| JUG-01 | Crear una pestaña Jugadas en el control | La línea de tiempo se actualiza durante el juego y se puede consultar después del cierre. |
| JUG-02 | Registrar cada acción confirmada que afecta al partido | Se incluye preparación, relojes, 24/14, control, saque, flecha, anotaciones, faltas, solicitudes, cancelaciones y concesiones de tiempo fuera, descansos, cierre de período, prórroga, cierre de partido y correcciones. Abrir un diálogo y navegar entre pestañas quedan fuera. |
| JUG-03 | Registrar período, tiempo, acción, operador, equipo y jugadora cuando corresponda | Un triple muestra jugadora, equipo, color y marcador resultante. Una anotación sin jugadora se atribuye al equipo. |
| JUG-04 | Conservar el orden real de confirmación | Dos jugadas a 06:30 aparecen en el mismo orden en todos los controles. |
| JUG-05 | Guardar acciones junto al cambio que producen y evitar duplicados | Dos confirmaciones del mismo cierre generan un solo evento. Al corregir un triple a doble, se conserva el original y se muestra el motivo y el operador. |
| JUG-06 | Mantener la línea de tiempo en el control | La pantalla pública muestra exclusivamente el marcador. |

## Entregas

1. Tablero público y enlace en Partido. Validar pantalla horizontal, lectura en dos dispositivos y consumo.
2. Pestaña Jugadas y registro inicial con los eventos de puntuación y faltas existentes.
3. Incorporar las demás acciones, ordenar por confirmación y verificar duplicados, correcciones y consulta después del cierre.
