# Eventos v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir cómo NeuroNet registra y comunica los hechos importantes de una tarea.

## 1. Qué es un evento

Un evento es un registro inmutable de algo que ocurrió: una tarea creada, un permiso concedido, una subtarea iniciada, un resultado entregado o una acción cancelada.

Los eventos permiten responder qué pasó, cuándo ocurrió, quién actuó y con qué autorización.

## 2. Principios

1. Los eventos describen hechos, no suposiciones.
2. Cada evento tiene un actor, una tarea y una hora identificables.
3. Los datos privados se minimizan; el evento puede referenciar datos protegidos sin copiarlos.
4. Un evento ya emitido no se modifica: una corrección crea un nuevo evento.
5. El usuario ve una versión clara y comprensible de los eventos relevantes.

## 3. Estructura mínima

```json
{
  "event_id": "evt_123",
  "type": "permission.granted",
  "task_id": "task_456",
  "actor_id": "person:ana_123",
  "target_id": "agent:personal:ana",
  "permission_id": "perm_789",
  "timestamp": "2026-08-01T12:00:00Z",
  "summary": "La usuaria autorizó búsquedas de información pública.",
  "evidence_reference": "audit://evt_123"
}
```

## 4. Tipos iniciales

| Categoría | Eventos |
| --- | --- |
| Tarea | `task.created`, `task.approved`, `task.started`, `task.completed`, `task.blocked`, `task.cancelled` |
| Plan | `plan.created`, `plan.updated`, `plan.approved`, `plan.rejected` |
| Permiso | `permission.requested`, `permission.granted`, `permission.used`, `permission.revoked`, `permission.expired` |
| Agente | `agent.discovered`, `agent.selected`, `agent.started`, `agent.updated`, `agent.completed`, `agent.failed` |
| Resultado | `result.created`, `result.reviewed`, `result.accepted` |
| Seguridad | `security.alert`, `access.denied`, `policy.violation` |

## 5. Flujo de ejemplo

Para una tarea de investigación, la secuencia puede ser:

1. `task.created`: el usuario expresa su objetivo.
2. `plan.created`: el agente personal propone pasos.
3. `plan.approved`: el usuario acepta el plan.
4. `permission.granted`: autoriza búsqueda de información pública.
5. `agent.started`: comienza el agente buscador.
6. `agent.completed`: el buscador entrega sus hallazgos.
7. `result.created`: se presenta un resumen al usuario.
8. `task.completed`: el usuario recibe el resultado final.

## 6. Historial para el usuario

La interfaz no debe mostrar códigos técnicos como primera capa. Debe mostrar una línea de tiempo con frases simples:

- “Aprobaste el plan de investigación.”
- “El agente buscador comparó tres alternativas.”
- “No se compartieron datos personales.”
- “La tarea fue completada.”

La versión técnica completa estará disponible cuando el usuario o un administrador autorizado necesite auditar el proceso.

## 7. Integridad y seguridad

Cada evento debe incluir un identificador único y una relación con la tarea y permiso que lo originaron. En fases posteriores, los eventos importantes podrán incluir firmas criptográficas y encadenamiento de hashes para reforzar su integridad.

El registro de eventos no reemplaza el cifrado, el control de acceso ni las políticas de privacidad.

## 8. MVP

El MVP registrará los eventos de tarea, plan, permiso y resultado en una única línea de tiempo. No requerirá firmas criptográficas ni un sistema de eventos distribuido todavía.

## 9. Próximo documento

Seguridad v0.1: amenazas iniciales, controles de protección y respuesta ante incidentes dentro de NeuroNet.
