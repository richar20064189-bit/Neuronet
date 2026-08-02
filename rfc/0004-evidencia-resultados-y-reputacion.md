# RFC 0004 — Evidencia, resultados y reputación de agentes

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC define cómo un agente entrega un resultado verificable, cómo el usuario revisa lo ocurrido y cómo NeuroNet construye señales de confianza sin convertir la reputación en una simple puntuación de estrellas.

## Problema

Un agente puede afirmar que completó una tarea sin que el usuario entienda qué hizo, qué fuentes usó o cuáles son las limitaciones del resultado. Además, una calificación aislada no refleja si un agente respeta permisos, comunica errores o completa tareas de manera consistente.

## Propuesta

### Resultado estructurado

Cada `task.result` debe incluir una salida legible por la persona y una estructura que permita verificar el proceso:

```json
{
  "task_id": "task_456",
  "status": "completed",
  "summary": "Se compararon tres opciones compatibles con el presupuesto.",
  "output_references": ["file://result_123"],
  "evidence_references": ["source_1", "source_2"],
  "permissions_used": ["perm_789"],
  "limitations": ["Los precios pueden cambiar antes de la compra."],
  "next_actions": ["Revisar opciones", "Solicitar una reserva"]
}
```

El resultado debe distinguir entre:

- **Hechos:** datos comprobados o recibidos de una fuente identificada.
- **Inferencias:** recomendaciones o conclusiones del agente.
- **Acciones confirmadas:** operaciones que realmente se ejecutaron.
- **Limitaciones:** incertidumbre, datos faltantes o riesgos pendientes.

### Evidencia

Una evidencia es una referencia a la fuente, archivo, evento o respuesta externa que sustenta una afirmación o acción. No siempre será pública; puede estar protegida y disponible solo para actores autorizados.

La evidencia debe incluir origen, fecha, relación con la tarea y nivel de acceso. NeuroNet debe evitar almacenar copias innecesarias de datos privados.

### Revisión del usuario

Al cerrar una tarea, el usuario puede:

1. Aceptar el resultado.
2. Marcarlo como incompleto o incorrecto.
3. Solicitar una aclaración, sin ampliar permisos automáticamente.
4. Reportar un problema de seguridad, privacidad o cobro.

La revisión genera eventos y no modifica el resultado original. Si se corrige el resultado, el agente entrega una nueva versión con referencia a la anterior.

## Señales de reputación

La reputación se calcula a partir de señales verificables, no de una única nota.

| Señal | Qué indica |
| --- | --- |
| Tareas completadas | Capacidad de entregar resultados en el alcance declarado. |
| Resultados aceptados | Utilidad percibida por usuarios autorizados. |
| Errores y bloqueos | Transparencia y estabilidad del agente. |
| Cumplimiento de permisos | Respeto de límites y ausencia de violaciones. |
| Cancelaciones | Frecuencia y causa de tareas detenidas. |
| Verificación del proveedor | Nivel de responsabilidad e identidad comprobada. |

Estas señales deben mostrar contexto: un agente nuevo no es automáticamente poco confiable, y muchas tareas pequeñas no prueban que puede ejecutar una tarea de alto riesgo.

## Protección contra manipulación

- Solo participantes verificados de una tarea pueden evaluarla.
- Una evaluación se vincula a una tarea y resultado existentes.
- Los reportes de seguridad se tratan por separado de la satisfacción general.
- El proveedor puede responder a un reporte, pero no borrar la evidencia.
- Las métricas agregadas deben detectar patrones anómalos antes de influir en recomendaciones.

## Privacidad

Los datos privados de una tarea no se vuelven públicos para construir reputación. El Marketplace puede mostrar métricas agregadas y estados de verificación, pero no objetivos, archivos o identidades de usuarios sin autorización explícita.

## MVP

El MVP almacenará resultado, limitaciones, eventos y una evaluación sencilla del usuario. No calculará una puntuación pública ni permitirá reseñas abiertas. El objetivo es validar la evidencia y experiencia de revisión antes de crear un sistema de reputación.

## No objetivos

- Garantizar que un resultado sea verdadero.
- Crear un puntaje universal de confianza.
- Resolver disputas legales o financieras.
- Mostrar tareas de usuarios como prueba pública.

## Decisiones abiertas

- Formato estándar de referencias de evidencia.
- Reglas de agregación de señales de reputación.
- Duración de retención de evidencia por tipo de tarea.
- Proceso de apelación ante suspensión o reportes graves.

## Siguiente RFC

RFC 0005 — Pagos, costos y autorización económica.
