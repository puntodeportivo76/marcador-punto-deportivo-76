# PD76 DEV-002 + DEV-003: integración aislada, candidato emulador

**No desplegar.** Proyecto ficticio `demo-pd76-integration`, Auth :9099, RTDB :9000, HTTP loopback, SDK local, CSP sin red remota. No contiene cuentas reales, claves reales, datos QA o producción. No modifica las versiones estables, las rutas anteriores ni el backup QA-001. El generador produce dos HTML completos reproducibles a partir del candidato DEV-003 revisado.

## Diseño de datos y operaciones
- `pd76IntegrationV1/<scope>/operacion`: marcador, equipos seleccionados, publicidad, partido actual, nóminas, estadísticas y sincronización **del partido actual**.
- `meta`: catálogos, entrenadores, configuración y resultados cerrados, configuración compartida de overlay.
- `archivo`: nóminas, estadísticas y sincronización de partidos previos. Preparar y cerrar usan una transacción del alcance completo para mantener atomicidad y mover datos archivados; las acciones de juego operan sobre el subárbol activo. No se abre la raíz real. Conserva recibos de idempotencia y lógica previa. Canasta + falta utiliza una sola transacción del subárbol activo; se bloquea sin conexión y se desactiva la vía anterior de dos etapas. La cola offline de canasta + falta queda pendiente de diseño y validación; no se elimina ninguna cola. No es todavía migración a las reglas reales de Desarrollo.
- Lecturas históricas explícitas consultan archivo cuando faltan en operación. Escrituras antiguas en estadísticas, nóminas y sincronización se rechazan mediante reglas del emulador. Las operaciones multipath traducen a su partición y conservan una sola actualización atómica.
- Escuchas idénticas comparten un único callback del SDK por URL y sesión autenticada, con alta/baja de consumidores y caché borrada al cambiar identidad. Firebase ya puede optimizar suscripciones de transporte: no equiparar el número de callbacks o bytes JSON del callback con consumo facturado de red.
- Modo overlay normal lectura; modo explícito `config=1` permite guardar auspiciadores/MVP por operador en el alcance. Demostración offline permanece local. El perfil viewer tiene acceso a marcador, nombres y config pero no a estadísticas individuales; para ofrecer métricas del descanso a un viewer no operador queda una proyección agregada independiente por validar.

## CI
En GitHub Actions (rama de laboratorio), contraseña ficticia aleatoria efímera por ejecución, acceso de fixtures mediante SDK Admin limitado a emulador loopback, sin credenciales incorporadas ni logs de autenticación en artefactos. Instalar dependencias fijadas y ejecutar Auth/Realtime Database emuladores. Benchmark A/B usa el mismo código real de registro de anotación y la misma carga sintética con catálogo e historial de ~512 KB. Reporta p50/p95 de confirmación de SDK y volumen JSON de callbacks, **no** latencia Chile/nube ni bytes facturables. Prueba reglas, concurrencia y duplicación. Selenium ejecuta el control completo y overlay conectado contra emulador; no reemplaza QA de Firebase remoto. Evidencia JUnit exportada con resultados observados, no sube ni modifica TestLink.

## Instrumentación DEV-002: auditoría ampliada
- `?audit=1` activa medición en cada invocación cruda al SDK; sin parámetro el wrapper es identidad. Se registran get/set/update/runTransaction, intentos y reintentos del callback, alta/baja de escucha remota a nivel SDK, snapshot inicial y actualizaciones y latencia de resolución.
- El informe `audit_sdk_results.json` separa pestañas y fases de prueba, duración de casos y bytes JSON; nunca guarda valores de datos. Los snapshots del adaptador ya no se confunden con cada consumidor lógico. El navegador mide inactividad pausada, operaciones del juego, cierre y preparación, y overlays. Los bytes son tamaños JSON de los callbacks, NO bytes de red o facturados.
- La auditoría remota necesitará configuración y reglas verificadas de un ámbito dedicado en Desarrollo, no una conversión directa de las reglas de fixtures ni credenciales en código. Mantener el proyecto remoto fuera de la CI emulada.
 
## Puerta de promoción
1. CI verde y revisión de evidencias; comprobar también faltas especiales, tiros libres y canasta+falta, 24/14 y todos los distintos vencimientos/reinicios, periodos y prórroga, sustituciones, crónica CSV, permisos, dos dispositivos reales.
2. Medir p50/p95 y consumo real bajo red chilena en ámbito de Desarrollo con credenciales autorizadas y reglas específicas revisadas. Validar migración, rollback, acceso de visor sin datos personales y reglas completas. No reutilizar proyecto ficticio ni las reglas fixtures.
3. Reconciliar casos nuevos con TestLink local en una build nueva; no modificar evidencia histórica QA-001 ni inferir casos aprobados a partir de la batería emulador.
4. Solo después de aprobar estos puntos se prepara canal de Hosting Desarrollo independiente. Producción congelada.

Base: rama `dev/003-control-overlays-lab`, commit visual 540bdb942604fc0b5a403ca58cedd38d6a420c86. 
