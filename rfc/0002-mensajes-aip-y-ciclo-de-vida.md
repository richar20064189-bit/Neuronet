# RFC 0002 — Mensajes AIP y ciclo de vida de tareas

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC define el sobre común de los mensajes AIP y los estados permitidos de una tarea. Su propósito es que distintos agentes puedan solicitar, aceptar, actualizar, terminar o cancelar trabajo de forma predecible y trazable.

## Problema

Los agentes necesitan una forma consistente de intercambiar tareas sin asumir cómo está construido el otro agente. También se debe saber con claridad si una tarea espera aprobación, está en curso, quedó bloqueada o terminó.

## Propuesta

### Sobre de mensaje AIP

Todo mensaje AIP debe usar el siguiente formato:

```json
{
  "version": "aip/0.1",
  "message_id": "msg_123",
  "correlation_id": "corr_123",
  "type": "task.request",
  "timestamp": "2026-08-02T12:00:00Z",
  "from": "agent:personal:ana",
  "to": "agent:search:travel_v1",
  "task_id": "task_456",
  "permission_token": "signed_permission_token",
  "payload": {}
}
```

| Campo | Uso |
| --- | --- |
| `version` | Versión de AIP que interpreta el mensaje. |
| `message_id` | Identificador único del mensaje. |
| `correlation_id` | Agrupa mensajes de la misma operación. |
| `type` | Indica el contrato de `payload`. |
| `timestamp` | Momento de emisión en formato UTC. |
| `from` / `to` | Identidades verificables de emisor y receptor. |
| `task_id` | Tarea principal a la que pertenece el mensaje. |
| `permission_token` | Permiso aplicable, cuando la acción lo requiere. |
| `payload` | Información propia de cada tipo de mensaje. |

Los mensajes no deben incluir secretos, credenciales ni datos sensibles fuera del alcance del permiso.

### Tipos de mensaje iniciales

| Tipo | Emisor | Propósito |
| --- | --- | --- |
| `task.request` | Orquestador o agente | Pedir a un agente una subtarea definida. |
| `task.accepted` | Agente receptor | Confirmar que puede ejecutar la tarea. |
| `task.update` | Agente receptor | Informar avance, pregunta o cambio relevante. |
| `task.result` | Agente receptor | Entregar resultado y evidencia. |
| `task.error` | Agente receptor | Informar bloqueo o fallo estructurado. |
| `permission.request` | Agente | Solicitar un permiso adicional. |
| `task.cancel` | Usuario u orquestador | Detener trabajo activo. |

## Ciclo de vida de una tarea

```mermaid
stateDiagram-v2
    [*] --> draft
    draft --> awaiting_approval: plan creado
    awaiting_approval --> running: plan aprobado
    awaiting_approval --> cancelled: rechazado o cancelado
    running --> blocked: falta permiso o dato
    blocked --> running: resuelto y aprobado
    running --> completed: resultado aceptado
    running --> cancelled: cancelación o revocación
    blocked --> cancelled: cancelación o revocación
    completed --> [*]
    cancelled --> [*]
```

| Estado | Significado |
| --- | --- |
| `draft` | La tarea fue creada, pero todavía no tiene plan final. |
| `awaiting_approval` | Existe un plan o acción que espera confirmación del usuario. |
| `running` | Uno o más agentes ejecutan trabajo autorizado. |
| `blocked` | No puede continuar por falta de datos, permiso o servicio. |
| `completed` | Tiene un resultado final disponible para el usuario. |
| `cancelled` | Fue detenida por el usuario, sistema o revocación aplicable. |

## Contratos mínimos

### `task.request`

El `payload` debe incluir `goal`, `constraints`, `expected_output` y, cuando aplique, `input_references`. El receptor debe responder con `task.accepted`, `permission.request` o `task.error`.

### `task.update`

Debe incluir un resumen claro, estado de la subtarea y cualquier cambio de riesgo, costo o alcance. No debe usarse para ocultar un error definitivo.

### `task.result`

Debe incluir `status`, `summary`, `output_references`, `limitations` y `evidence_references` cuando existan. El resultado distingue claramente entre información propuesta y acciones confirmadas.

### `task.error`

Debe incluir `code`, `summary`, `recoverable` y una sugerencia de siguiente paso. Los códigos iniciales son: `permission_denied`, `permission_expired`, `invalid_request`, `capability_unavailable`, `external_service_unavailable` y `cancelled`.

## Idempotencia y orden

Los receptores deben tratar el mismo `message_id` como una repetición y no ejecutar dos veces una acción. Los mensajes pueden llegar fuera de orden; el estado de la tarea y los eventos determinan cuál es la transición válida.

## Cancelación y revocación

Un `task.cancel` detiene trabajo futuro. Si también existe una revocación de permiso, todo agente debe dejar de usar ese permiso y emitir un evento o `task.update` que confirme el estado de detención.

## Compatibilidad

Un agente que no soporte la versión indicada debe responder `agent_not_compatible` y no intentar interpretar parcialmente el mensaje.

## No objetivos

- Transporte de mensajes definitivo.
- Ejecución en tiempo real o colas distribuidas.
- Pagos y contratos.
- Lenguaje interno de razonamiento de los agentes.

## Decisiones abiertas

- Formato de firma de los mensajes, además del token de permiso.
- Tamaño máximo de `payload` y uso de referencias a archivos.
- Reglas de reintento y tiempos de espera por tipo de tarea.
- Versionado y negociación de capacidades AIP.

## Siguiente RFC

RFC 0003 — Descubrimiento de agentes y negociación de capacidades.
