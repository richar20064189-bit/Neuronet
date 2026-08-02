# RFC 0009 — AIP Core v0.1

**Estado:** Propuesta
**Proyecto:** NeuroNet / AIP
**Fecha:** 2026-08-02
**Actualiza:** RFC 0002, RFC 0003, RFC 0004, RFC 0007 y RFC 0008, solo en los aspectos indicados en la sección 22.
**Relacionado con:** RFC 0006

## 1. Estado

Este documento define una propuesta consolidada para el núcleo mínimo implementable de Agent Interoperability Protocol (AIP) versión `aip/0.1`. No ratifica ni sustituye silenciosamente los RFC anteriores: sus cambios, adopciones y extensiones se declaran expresamente en la sección 22.

## 2. Resumen

AIP Core v0.1 define un sobre de mensaje, correlación, identidad lógica, ocho mensajes iniciales, transiciones básicas de tareas, errores estructurados, referencias de evidencia y requisitos de conformance. Su propósito es permitir que dos implementaciones independientes intercambien una consulta de capacidad o una tarea sin exigir un Marketplace, proveedor de IA, método de pago, transporte o sistema de identidad central.

## 3. Motivación

Los RFC iniciales describen mensajes, discovery, evidencia, transporte y compatibilidad, pero superponen decisiones de producto con decisiones de protocolo. AIP Core separa la unidad mínima interoperable de extensiones opcionales. El núcleo especifica resultados observables; no prescribe razonamiento interno, persistencia, UI ni arquitectura de despliegue.

## 4. Terminología normativa

Las palabras **MUST**, **MUST NOT**, **SHOULD**, **SHOULD NOT** y **MAY** son normativas:

- **MUST** / **MUST NOT**: requisito indispensable para conformidad.
- **SHOULD** / **SHOULD NOT**: recomendación fuerte; una excepción requiere una razón explícita y documentable.
- **MAY**: opción permitida que no afecta la conformidad básica.

**Emisor** (`sender`) es quien crea un mensaje. **Receptor** (`recipient`) es su destinatario lógico. **Participante** es una identidad que envía o recibe mensajes. **Tarea** es una unidad de trabajo identificada por `task_id`. **Correlación** agrupa los mensajes de una misma interacción. **Evidencia** es una referencia a información ya existente que respalda un evento, resultado o error.

## 5. Principios de diseño

1. El Core MUST ser implementable localmente y entre terceros sin depender de NeuroNet.
2. El Core MUST separar protocolo, transporte, identidad criptográfica, directorio y producto.
3. El Core MUST transportar solo el contexto mínimo necesario y MUST NOT exigir datos privados, prompts internos ni secretos.
4. El Core MUST usar mensajes y errores estructurados; texto humano no reemplaza contratos.
5. Las extensiones MUST NOT cambiar el significado de campos Core ni convertir en obligatoria una infraestructura opcional.

## 6. Alcance

Este RFC define únicamente:

- sobre universal y versionado AIP;
- identificadores, correlación e identidad lógica;
- discovery mínimo de capacidades;
- solicitud, aceptación, resultado, error y cancelación de tarea;
- idempotencia, orden y transiciones válidas;
- referencias de evidencia ya existentes;
- compatibilidad mínima y conformance.

## 7. No objetivos

No forman parte de AIP Core v0.1: pagos, reputación, Marketplace, memoria, permisos criptográficos definitivos, streaming, negociación económica, delegación multinivel, transporte obligatorio, descubrimiento federado ni blockchain. Una implementación MAY ofrecerlos mediante especificaciones de extensión separadas.

## 8. Sobre de mensaje

Todo mensaje Core MUST ser un objeto con exactamente los siguientes campos obligatorios, más campos opcionales definidos por este RFC o por una extensión compatible:

```json
{
  "aip_version": "aip/0.1",
  "message_id": "msg_01H...",
  "correlation_id": "corr_01H...",
  "message_type": "task.request",
  "sent_at": "2026-08-02T12:00:00.000Z",
  "sender": "agent:example:planner",
  "recipient": "agent:example:worker",
  "payload": {}
}
```

`task_id` MAY aparecer en el sobre solo donde este RFC lo permite. Es MUST para `task.accepted`, `task.result`, `task.error` y `task.cancel`; es MUST NOT para `capability.query`, `capability.result` y `protocol.error`; y es MAY para `task.request` cuando el emisor crea y comunica el identificador de la tarea en el mismo mensaje. Por tanto, `task.error` siempre está asociado a una tarea conocida y `protocol.error` puede representar un fallo anterior a la creación de una tarea.

| Campo | Reglas |
| --- | --- |
| `aip_version` | String exacto de versión del protocolo. MUST ser `aip/0.1` para este perfil. |
| `message_id` | String no vacío, único por emisor dentro de su ventana de deduplicación. |
| `correlation_id` | String no vacío que MUST conservarse en todas las respuestas y mensajes derivados. |
| `message_type` | Uno de los tipos de la sección 9. |
| `sent_at` | Marca ISO 8601 en UTC. |
| `sender` / `recipient` | Identidades lógicas no vacías. No prueban por sí mismas control criptográfico. |
| `task_id` | Identificador no vacío de tarea cuando aplica. |
| `payload` | Objeto que MUST cumplir el esquema del tipo de mensaje. |

El sobre MUST NOT incluir credenciales, claves privadas, tokens de acceso, trazas de pila ni instrucciones internas del modelo. Un transporte o extensión de autenticación MAY añadir metadatos fuera del sobre Core.

## 9. Tipos de mensaje

Los únicos tipos Core iniciales son:

| Tipo | Propósito |
| --- | --- |
| `capability.query` | Solicitar candidatos que declaran una capacidad. |
| `capability.result` | Devolver candidatos o una lista vacía. |
| `task.request` | Solicitar una tarea nueva. |
| `task.accepted` | Aceptar una tarea para ejecución. |
| `task.result` | Entregar el resultado estructurado producido por el agente. |
| `task.error` | Informar un fallo estructurado asociado a una tarea conocida. |
| `task.cancel` | Solicitar o confirmar la cancelación de una tarea. |
| `protocol.error` | Informar un fallo estructurado antes de crear o asociar una tarea. |

Los ocho tipos de esta tabla son los tipos iniciales de AIP Core v0.1. Cuando todavía sea posible producir una respuesta AIP, un receptor MUST usar `protocol.error` para `invalid_envelope`, `unsupported_aip_version`, `unsupported_message_type`, `message_id_conflict`, un payload inválido de `capability.query` y cualquier otro fallo anterior a la creación de una tarea. Un receptor MUST usar `task.error` solo cuando conoce el `task_id` de la tarea afectada.

## 10. Esquema de cada payload

### 10.1 `capability.query`

```json
{
  "capability": "software-planning",
  "aip_version": "aip/0.1"
}
```

`capability` y `aip_version` MUST ser strings no vacíos. Campos de precio, reputación, riesgo, permisos, ranking o filtros federados MAY definirse en extensiones y MUST NOT ser necesarios para interpretar esta consulta.

### 10.2 `capability.result`

```json
{
  "capability": "software-planning",
  "aip_version": "aip/0.1",
  "candidates": [
    {
      "agent_id": "agent:example:planner",
      "name": "Planner",
      "aip_versions": ["aip/0.1"],
      "capabilities": ["software-planning"],
      "availability": "available",
      "endpoint": "local://planner"
    }
  ]
}
```

`candidates` MUST ser un arreglo, incluso si está vacío. Cada candidato MUST incluir los campos mostrados. El orden MAY ser determinista, pero el Core no define ranking ni reputación.

### 10.3 `task.request`

```json
{
  "goal": "Crear un plan de implementación",
  "requested_capability": "software-planning",
  "input_references": []
}
```

`goal` y `requested_capability` MUST ser strings no vacíos. `input_references` MUST ser un arreglo cuando esté presente. El emisor MAY incluir un `task_id` para proponerlo. Si `task.request` no contiene `task_id`, el receptor MUST crear uno único al aceptar la tarea y MUST incluirlo en `task.accepted` y en todo mensaje posterior relacionado.

### 10.4 `task.accepted`

```json
{
  "status": "accepted"
}
```

`status` MUST ser exactamente `accepted`. Un receptor MUST emitir `task.accepted` antes de enviar un resultado exitoso, salvo que un perfil futuro especifique una interacción síncrona distinta.

### 10.5 `task.result`

```json
{
  "status": "completed",
  "summary": "Plan de implementación preparado.",
  "limitations": ["Resultado local de referencia."],
  "output_references": []
}
```

`status` MUST ser `completed`. `summary` MUST ser string no vacío. `limitations` y `output_references` MUST ser arreglos. Este payload describe el resultado que produce el agente y MUST NOT depender de que un tercero haya persistido evidencia después de producirlo.

### 10.6 `task.error`

```json
{
  "code": "agent_unavailable",
  "summary": "El agente no está disponible.",
  "recoverable": true,
  "retry_after": "2026-08-02T12:05:00.000Z",
  "details": {},
  "evidence_references": []
}
```

`task.error` MUST incluir `task_id` en el sobre. `code`, `summary` y `recoverable` MUST estar presentes. `retry_after`, si existe, MUST ser ISO 8601 UTC. `details` MAY incluir información segura para diagnóstico, pero MUST NOT contener secretos, credenciales, trazas, prompts internos ni datos personales no autorizados. `evidence_references` MAY estar presente solo para evidencia ya existente.

### 10.7 `protocol.error`

```json
{
  "code": "unsupported_aip_version",
  "summary": "La versión AIP no es compatible.",
  "recoverable": false,
  "related_message_id": "msg_01H...",
  "retry_after": "2026-08-02T12:05:00.000Z",
  "details": {}
}
```

`code`, `summary` y `recoverable` MUST estar presentes. `related_message_id` MAY identificar el mensaje que causó el error. `retry_after`, si existe, MUST ser ISO 8601 UTC. `details` MAY incluir información segura para diagnóstico, pero MUST NOT contener secretos, credenciales, trazas, prompts internos ni datos personales no autorizados. `protocol.error` MUST NOT incluir `task_id`.

### 10.8 `task.cancel`

```json
{
  "reason": "cancelled_by_sender"
}
```

`reason` MUST ser string no vacío. Una confirmación de cancelación MUST usar el mismo `task_id` y puede usar `task.error` con código `cancelled` hasta que un perfil posterior defina un mensaje de confirmación independiente.

## 11. Ciclo de vida

```mermaid
stateDiagram-v2
  [*] --> requested: task.request
  requested --> accepted: task.accepted
  requested --> failed: task.error
  accepted --> completed: task.result
  accepted --> failed: task.error
  requested --> cancelled: task.cancel
  accepted --> cancelled: task.cancel / task.error(cancelled)
  completed --> [*]
  failed --> [*]
  cancelled --> [*]
```

`protocol.error` no participa en el ciclo de vida de una tarea porque no tiene `task_id`. Un `task.result` MUST NOT seguir a un estado terminal `failed` o `cancelled`. Un `task.error` terminal MUST NOT convertirse posteriormente en resultado exitoso para el mismo `task_id`; una nueva tentativa MUST usar un nuevo `task_id` y MAY conservar `correlation_id` si pertenece a la misma interacción de alto nivel.

## 12. Idempotencia

Un receptor MUST conservar los `message_id` procesados durante una ventana documentada. Para AIP Core v0.1, dos mensajes con el mismo `message_id` son equivalentes solo si, después de parsear JSON, coinciden todos los campos Core del sobre, `task_id` cuando exista, todos los campos opcionales reconocidos y el `payload` completo. El orden de propiedades JSON y el whitespace no importan; el orden de los elementos de arreglos sí importa. Los campos de transporte externos al sobre no participan en la comparación.

Al recibir un duplicado equivalente del mismo emisor, el receptor MUST NOT ejecutar de nuevo una tarea ni crear evidencia duplicada; SHOULD volver a emitir o recuperar la respuesta previamente producida. Si el mismo `message_id` contiene cualquier diferencia relevante según esta regla, el receptor MUST responder `protocol.error` con código `message_id_conflict`. La canonización criptográfica normativa queda fuera de AIP Core v0.1 y pertenece a una futura extensión de seguridad.

## 13. Orden

Los transportes MAY entregar mensajes fuera de orden. El receptor MUST validar las transiciones de la sección 11 por `task_id`. `task.result`, `task.error` o `task.cancel` recibidos antes de una solicitud conocida MUST rechazarse con `invalid_task_state` o conservarse solo como evento no aplicado, según la política local. `correlation_id` no reemplaza la validación de estado de la tarea.

## 14. Cancelación

Un participante autorizado MAY enviar `task.cancel` antes o después de `task.accepted`. El receptor MUST detener trabajo futuro que todavía controle y MUST NOT producir un nuevo `task.result` tras aceptar la cancelación. Si no puede cumplirla por una operación ya irreversible, MUST responder `task.error` con un código seguro y evidencia disponible; los mecanismos de autorización quedan fuera del Core.

## 15. Errores

El registro mínimo de códigos Core es:

| Código | Uso | Tipo de error |
| --- | --- | --- |
| `invalid_envelope` | Falta o no es válido un campo del sobre. | `protocol.error` si es posible responder. |
| `unsupported_aip_version` | No existe compatibilidad de `aip_version`. | `protocol.error`. |
| `unsupported_message_type` | El tipo no pertenece al Core soportado. | `protocol.error`. |
| `message_id_conflict` | Un ID duplicado tiene contenido diferente. | `protocol.error`. |
| `invalid_request` | El payload no cumple el esquema. | `protocol.error` antes de crear tarea; `task.error` para una tarea conocida. |
| `capability_unavailable` | No hay candidato compatible o disponible. | `capability.result` vacío para discovery; `task.error` si afecta una tarea conocida. |
| `agent_not_found` | La identidad o agente solicitado no es conocido. | `task.error` para una tarea conocida. |
| `agent_unavailable` | El agente no acepta la tarea en ese momento. | `task.error` para una tarea conocida. |
| `invocation_failed` | La ejecución no pudo completarse. | `task.error` para una tarea conocida. |
| `invalid_task_state` | La transición solicitada no es válida. | `task.error` para una tarea conocida. |
| `cancelled` | La tarea fue cancelada. | `task.error` para una tarea conocida. |
| `evidence_unavailable` | La evidencia solicitada no puede referenciarse. | `task.error` para una tarea conocida. |

Los errores anteriores a una tarea MUST usar `protocol.error`; los asociados a una tarea conocida MUST usar `task.error`. Una implementación MUST preferir estos mensajes a un error de transporte no estructurado cuando pueda responder AIP. Los códigos de autenticación y autorización definitivos se reservan para una extensión de seguridad.

## 16. Evidencia

`evidence_references` es un arreglo de referencias opacas o localizables que MUST identificar evidencia ya existente y MAY aparecer en `task.error`. Un `task.result` Core no requiere referencias de evidencia para ser válido.

Para evitar dependencia circular, una implementación MAY producir y conservar el `task.result` original y después persistir eventos o evidencia. Ese paso MUST NOT cambiar el contenido original del resultado ni exigir que el agente conozca la persistencia del coordinador. Una futura extensión Evidence MAY definir el mensaje o evento que enlace el resultado con referencias posteriores; tal enlace no es un requisito de AIP Core v0.1.

El formato, acceso, integridad, retención y exportación de evidencia quedan para una extensión de Evidence.

## 17. Seguridad mínima

El Core proporciona identidad lógica, no autenticación. Los receptores MUST validar la forma del sobre antes de procesar el payload, MUST rechazar versiones no compatibles, MUST implementar deduplicación básica y MUST minimizar los datos en errores y evidencia. El Core MUST NOT asumir que `sender` controla una clave ni que un endpoint es confiable.

RFC 0006 sigue siendo la propuesta para firmas, claves, revocación y autenticación. Ninguna implementación MAY declararse criptográficamente segura solo por ser AIP Core compatible.

## 18. Privacidad

Un mensaje Core MUST contener solo información necesaria para su tipo. Los participantes SHOULD usar `input_references` y `output_references` en lugar de incrustar datos voluminosos o sensibles. Los registros de mensaje, errores y evidencia MUST NOT incluir secretos, credenciales, prompts internos ni datos personales sin una base autorizada. La exposición de una referencia no MUST implicar acceso al contenido referenciado.

## 19. Versionado

`aip_version` versiona el protocolo y MUST NOT confundirse con:

- la versión de software del agente;
- la versión de un manifiesto o esquema de capacidad;
- la versión de una extensión;
- la versión de un payload de aplicación.

Para AIP Core v0.1, ambas partes MUST soportar `aip/0.1`. Un receptor MUST rechazar una versión incompatible con `unsupported_aip_version` y MUST NOT interpretar parcialmente campos obligatorios desconocidos. Campos opcionales desconocidos MAY ignorarse si no alteran semántica Core.

## 20. Conformance

Una implementación puede declarar **“AIP Core v0.1 compatible”** solo si:

1. valida el sobre de la sección 8;
2. rechaza versiones incompatibles;
3. detecta `message_id` duplicados y conflictos;
4. conserva `correlation_id` en respuestas derivadas;
5. procesa `capability.query` y emite `capability.result`;
6. procesa `task.request`;
7. emite `task.accepted`, `task.result` o `task.error` para una tarea conocida según corresponda;
8. procesa `task.cancel`;
9. emite `protocol.error` para fallos anteriores a una tarea cuando pueda responder AIP;
10. pasa los vectores públicos de la sección 21.

La declaración SHOULD identificar el perfil de transporte, almacenamiento y seguridad usado, sin presentarlos como requisitos del Core.

## 21. Vectores de prueba requeridos

La suite pública de conformance MUST incluir al menos:

1. sobre `capability.query` válido;
2. `capability.result` vacío válido;
3. descubrimiento con candidato compatible;
4. `task.request` seguido por `task.accepted` y `task.result` válido;
5. `task.request` seguido por `task.error` seguro y con `task_id`;
6. versión incompatible rechazada con `protocol.error` sin `task_id`;
7. payload inválido de `capability.query` rechazado con `protocol.error` sin `task_id`;
8. `message_id` duplicado equivalente idempotente;
9. `message_id` duplicado con cualquier diferencia relevante rechazado con `protocol.error` y `message_id_conflict`;
10. resultado tras cancelación rechazado;
11. preservación de `correlation_id` y `task_id`.
12. sobre inválido que, cuando sea posible responder AIP, genera `protocol.error` sin `task_id`.

## 22. Relación con RFC 0002–0008

| RFC | Decisión de este RFC |
| --- | --- |
| 0002 | Adopta mensajes y ciclo de tarea, pero reemplaza para Core los nombres del sobre y define ocho tipos, incluido `protocol.error` para fallos sin tarea. `task.update`, `permission.request`, `permission_token` y la exigencia de evidencia en el resultado pasan a extensiones. |
| 0003 | Adopta la compatibilidad por capacidad y versión. Modifica su scope: Marketplace, ranking, precio, reputación, riesgo y negociación no pertenecen al Core. |
| 0004 | Adopta evidencia como referencia protegible y la separación entre resultado y revisión. Modifica la exigencia de `evidence_references` en todo resultado: el Core permite evidencia ya existente, pero no define un enlace posterior. Una futura extensión Evidence podrá hacerlo sin mutar el resultado. Reputación queda fuera. |
| 0005 | Pagos y autorización económica permanecen fuera del Core. |
| 0006 | Firma, control de claves, autenticación y revocación siguen como extensión relacionada; no son precondición de conformance Core. |
| 0007 | Adopta idempotencia, trazabilidad y errores no reintentables. Modifica la premisa de HTTPS base: el Core no exige transporte. Reintentos y tiempos de espera son perfiles de transporte. |
| 0008 | Adopta `aip/0.1` y rechazo de incompatibilidad. Aclara que versión AIP, versión de agente y versión de esquema de capacidad son conceptos distintos. |

Contradicciones encontradas: RFC 0002 usa nombres de sobre distintos, no define un error previo a tarea y mezcla permiso con transporte de mensaje; RFC 0003 vuelve Marketplace y criterios económicos parte práctica del discovery; RFC 0004 crea una posible dependencia circular entre resultado y evidencia; RFC 0007 presupone HTTPS; y los RFC no separan consistentemente las tres clases de versión. Este RFC las resuelve solo para AIP Core v0.1.

## 23. Compatibilidad con Sprint 001

Sprint 001 es una implementación de referencia local, no una implementación completa de AIP Core. Es compatible conceptualmente con: agentes con `aip/0.1`, capacidades, `correlation_id`, selección explícita, `task_id`, resultado estructurado, evidencia append-only y errores auditables.

No cumple todavía la conformance de la sección 20 porque no genera el sobre Core ni procesa los ocho mensajes. `invocation_id` y `operation_id` son identificadores locales de ejecución y auditoría; MUST NOT sustituir a `message_id` o `task_id` en una implementación interoperable.

## 24. Decisiones abiertas

1. Sintaxis y resolución interoperable de identidades lógicas.
2. Algoritmos, canonización y rotación de firmas.
3. Esquema formal JSON Schema y registro de extensiones.
4. Ventana mínima de deduplicación, límites de tamaño y perfiles de almacenamiento.
5. Formato, acceso e integridad verificable de evidencia, incluido un mensaje o evento de enlace posterior a `task.result`.
6. Perfiles de transporte, entrega asíncrona y reintentos.
7. Gobernanza del registro de capacidades y códigos de error.

## 25. Plan de implementación

1. Publicar JSON Schema y vectores de prueba de este RFC sin cambiar los RFC históricos.
2. Añadir un adaptador de sobre AIP a la referencia del Sprint 001, manteniendo sus módulos reemplazables.
3. Implementar conformance local para discovery, solicitud, aceptación, resultado, error y cancelación.
4. Definir extensiones separadas de Evidence, Security, Transport y Capability Registry; Evidence definirá el enlace posterior entre un resultado inmutable y referencias de evidencia.
5. Validar interoperabilidad entre dos implementaciones independientes antes de promover AIP Core más allá de propuesta.
