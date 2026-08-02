# Sprint 001 — Core Flow Validation

**Estado:** Propuesto; pendiente de revisión arquitectónica y aprobación del CEO
**Tipo:** Planificación de implementación
**Base documental:** Foundation v0.1, MASTER ROADMAP, RFC 0002, RFC 0003, RFC 0004, RFC 0007 y RFC 0008

## 1. Objetivo

Validar, en una sola aplicación local y modular, el flujo mínimo de NeuroNet:

1. Registrar dos agentes.
2. Declarar sus capacidades.
3. Buscar un agente por capacidad.
4. Invocar una tarea.
5. Recibir un resultado estructurado.
6. Guardar evidencia auditable de la interacción.

El resultado del sprint es una implementación de referencia verificable. No es una plataforma, un marketplace ni una implementación definitiva de AIP.

## 2. Contexto

NeuroNet se encuentra en etapa pre-estándar. La prioridad establecida por el MASTER ROADMAP es validar una unidad mínima de interoperabilidad sin acoplarla a un producto, directorio central, proveedor de IA o infraestructura distribuida.

La referencia actual contiene un flujo local de registro, discovery, invocación y evidencia, pero sus límites viven dentro de `reference/web-console/src/`. Este sprint define la estructura conceptual que una implementación posterior deberá adoptar y los comportamientos observables que deberá demostrar. Los RFC existentes son propuestas v0.1 y no se modifican ni se reinterpretan como un estándar cerrado.

## 3. Alcance

El sprint incluye únicamente:

- Registro local de exactamente dos agentes de referencia.
- Declaración de identificador, nombre, versión AIP soportada, capacidades, disponibilidad y endpoint local de cada agente.
- Búsqueda determinista por una capacidad declarada.
- Selección explícita de un agente candidato disponible.
- Invocación local de una tarea de bajo riesgo.
- Resultado estructurado con estado, resumen, limitaciones y referencias de evidencia.
- Registro local append-only de los eventos observables de la interacción.
- Pruebas unitarias e integración del flujo descrito en este documento.

## 4. Fuera de alcance

No se incluye:

- Marketplace, directorio público o ranking de agentes.
- Pagos, estimaciones económicas, facturación o escrow.
- Blockchain, Kafka, Kubernetes, microservicios distribuidos o multi-cloud.
- OAuth complejo, identidad descentralizada completa, firmas criptográficas finales o revocación distribuida.
- SDK público, API pública, conectores externos o proveedor de IA.
- Reputación, reseñas públicas, memoria avanzada o almacenamiento de datos personales.
- Optimización para millones de agentes, colas, reintentos de red o transporte asíncrono.
- Cambios a RFCs, documentación fundacional o a la interfaz web actual fuera de lo estrictamente necesario para demostrar el flujo.

## 5. Casos de uso

### CU-01 — Registrar agentes de referencia

El sistema registra Agent A y Agent B en un registro local. Cada registro contiene solo metadatos de capacidad; no incluye credenciales, instrucciones internas ni datos de tareas.

### CU-02 — Descubrir una capacidad

Un usuario solicita una capacidad, por ejemplo `software-planning`. El módulo de discovery devuelve solo agentes disponibles que declaran esa capacidad y que soportan `aip/0.1`.

### CU-03 — Seleccionar e invocar un agente

El kernel selecciona de forma explícita uno de los candidatos retornados y envía una solicitud de tarea local. La selección queda registrada con su justificación mínima: coincidencia de capacidad y disponibilidad.

### CU-04 — Recibir un resultado y evidencia

El agente devuelve un resultado estructurado. El kernel registra los eventos de la interacción y guarda referencias de evidencia asociadas a la invocación y al resultado.

### CU-05 — Informar un fallo controlado

Si no existe agente compatible, el sistema retorna un error estructurado y deja evidencia del intento. No inventa resultados ni cambia el estado a completado.

## 6. Arquitectura mínima

El MVP permanece como una única aplicación modular, ejecutable localmente. No hay servicios remotos obligatorios ni comunicación entre procesos.

```text
reference/
├── kernel/
├── registry/
├── discovery/
├── invocation/
└── evidence/
```

```mermaid
flowchart LR
  U["Usuario"] --> K["kernel"]
  K --> R["registry"]
  K --> D["discovery"]
  D --> R
  K --> I["invocation"]
  I --> A["Agente seleccionado"]
  K --> E["evidence"]
```

Las dependencias apuntan hacia contratos internos. `kernel` coordina el caso de uso, pero no conoce el formato de persistencia ni implementa las reglas internas de registro, búsqueda, invocación o evidencia.

## 7. Responsabilidades de cada módulo

| Módulo | Responsabilidad | No debe hacer |
| --- | --- | --- |
| `kernel` | Orquestar el flujo, validar su secuencia y componer los contratos internos. | Persistir directamente, filtrar agentes por su cuenta o generar respuestas de agentes. |
| `registry` | Registrar y consultar perfiles de agentes locales. | Ordenar por reputación, ejecutar tareas o almacenar evidencia. |
| `discovery` | Buscar candidatos mediante capacidades y disponibilidad usando el registro como dependencia. | Ser un marketplace, aplicar pagos o revelar datos de tareas. |
| `invocation` | Entregar una solicitud al agente seleccionado y normalizar su resultado o error. | Elegir al agente, persistir evidencia o llamar servicios externos. |
| `evidence` | Añadir y leer eventos auditables asociados a una interacción. | Alterar eventos previos, calcular reputación o ejecutar tareas. |

## 8. Modelo de datos inicial

Los datos son locales y de prueba. La persistencia es reemplazable y no define AIP.

### AgentRecord

| Campo | Tipo | Regla |
| --- | --- | --- |
| `agent_id` | string | Único dentro del registro local. |
| `name` | string | Legible por personas. |
| `aip_versions` | string[] | Debe incluir `aip/0.1` para este sprint. |
| `capabilities` | string[] | Al menos una capacidad no vacía. |
| `availability` | enum | `available` o `unavailable`. |
| `endpoint` | string | Referencia local no secreta. |

### TaskInvocation

| Campo | Tipo | Regla |
| --- | --- | --- |
| `invocation_id` | string | Único por invocación. |
| `task_id` | string | Correlaciona la solicitud, el resultado y la evidencia. |
| `agent_id` | string | Debe referir a un agente seleccionado. |
| `aip_version` | string | `aip/0.1`. |
| `goal` | string | Obligatorio y no vacío. |
| `requested_capability` | string | Debe coincidir con la búsqueda que produjo el candidato. |
| `created_at` | timestamp ISO 8601 | Asignado al crear la invocación. |

### StructuredResult

| Campo | Tipo | Regla |
| --- | --- | --- |
| `task_id` | string | Debe coincidir con la invocación. |
| `status` | enum | `completed` o `failed`. |
| `summary` | string | Obligatorio cuando el estado es `completed`. |
| `limitations` | string[] | Siempre presente; puede estar vacío. |
| `output_references` | string[] | Referencias locales o vacías; no archivos privados embebidos. |
| `evidence_references` | string[] | Referencias a eventos de evidencia. |

### EvidenceEvent

| Campo | Tipo | Regla |
| --- | --- | --- |
| `event_id` | string | Único e inmutable. |
| `task_id` | string | Correlación obligatoria. |
| `invocation_id` | string | Obligatorio desde la invocación; el registro de agentes usa un identificador de operación. |
| `event_type` | enum | Ver contratos internos. |
| `recorded_at` | timestamp ISO 8601 | Asignado al añadir el evento. |
| `data` | object | Solo datos mínimos necesarios para explicar el evento. |

## 9. Contratos internos

Estos contratos son internos, versionados como `aip/0.1` para esta referencia y no constituyen una API pública.

| Operación | Entrada mínima | Salida | Error esperado |
| --- | --- | --- | --- |
| `registry.register(agent)` | `AgentRecord` | agente registrado | `invalid_agent`, `duplicate_agent_id` |
| `registry.findByCapability(capability)` | capacidad no vacía | `AgentRecord[]` | `invalid_capability` |
| `discovery.search(query)` | capacidad, versión AIP | candidatos compatibles | `invalid_query` |
| `invocation.invoke(request)` | `TaskInvocation` | `StructuredResult` | `agent_not_found`, `agent_unavailable`, `invalid_request`, `invocation_failed` |
| `evidence.append(event)` | `EvidenceEvent` sin `event_id` ni fecha | evento persistido | `invalid_evidence`, `evidence_write_failed` |
| `evidence.listByTask(task_id)` | `task_id` | eventos ordenados por registro | `invalid_task_id` |

El kernel solo utiliza estos contratos. La implementación de almacenamiento y los agentes de referencia son adaptadores sustituibles.

## 10. Flujo de extremo a extremo

```text
Usuario
  ↓
Registrar Agent A
  ↓
Registrar Agent B
  ↓
Buscar por capacidad
  ↓
Seleccionar agente
  ↓
Invocar tarea
  ↓
Recibir respuesta
  ↓
Guardar evidencia
```

Secuencia observable:

1. El kernel recibe `goal` y `requested_capability` válidos.
2. Registra Agent A y Agent B, y emite una evidencia por cada registro.
3. Discovery consulta el registro con la capacidad y `aip/0.1`.
4. El kernel selecciona un candidato disponible y registra la decisión.
5. Invocation recibe la solicitud con los identificadores de correlación.
6. El agente devuelve un `StructuredResult` o un error estructurado.
7. Evidence registra invocación, resultado o error.
8. El kernel devuelve el resultado y sus referencias de evidencia.

## 11. Manejo de errores

| Situación | Código | Comportamiento |
| --- | --- | --- |
| Perfil inválido | `invalid_agent` | Rechazar el registro; no crear evento de éxito. |
| Identificador duplicado | `duplicate_agent_id` | Mantener el registro anterior; registrar el rechazo. |
| Capacidad vacía o consulta inválida | `invalid_capability` / `invalid_query` | Rechazar antes de buscar. |
| Sin candidato compatible | `capability_unavailable` | Terminar sin invocación; registrar el resultado negativo. |
| Agente no disponible | `agent_unavailable` | No invocar; registrar la causa. |
| Solicitud inválida | `invalid_request` | No ejecutar el agente. |
| Fallo del agente | `invocation_failed` | Retornar resultado fallido y preservar evidencia. |
| Fallo al guardar evidencia | `evidence_write_failed` | Marcar la operación como fallida; no anunciar una interacción auditable como completada. |

No se reintenta automáticamente, no se modifican eventos previos y no se simula éxito después de un error.

## 12. Evidencia auditable

La evidencia local debe ser append-only a nivel de interfaz: una vez añadido un evento, el módulo no ofrece actualización ni borrado. El almacenamiento puede ser un archivo local para esta referencia, pero debe poder reemplazarse por otro adaptador sin cambiar el contrato.

Por cada flujo exitoso deben existir, como mínimo, eventos para:

1. Registro de Agent A.
2. Registro de Agent B.
3. Consulta de discovery.
4. Selección de agente.
5. Invocación.
6. Resultado.

Cada evento conserva correlación, fecha, tipo y el mínimo contexto necesario. No debe contener secretos, prompts internos, credenciales, datos personales ni una puntuación de reputación.

## 13. Casos de prueba

| ID | Escenario | Resultado esperado |
| --- | --- | --- |
| T-01 | Registrar Agent A válido. | Registro recuperable y evento de evidencia. |
| T-02 | Registrar Agent B válido. | Registro recuperable y evento de evidencia. |
| T-03 | Registrar un identificador duplicado. | Error `duplicate_agent_id`; no reemplaza el agente original. |
| T-04 | Buscar una capacidad declarada. | Devuelve solo agentes disponibles y compatibles con `aip/0.1`. |
| T-05 | Buscar una capacidad inexistente. | Resultado vacío y error o evento `capability_unavailable`; no se invoca agente. |
| T-06 | Invocar agente seleccionado con tarea válida. | Resultado `completed` con los campos estructurados requeridos. |
| T-07 | Intentar invocar un agente no disponible. | Error `agent_unavailable` y evidencia de fallo. |
| T-08 | Ejecutar el flujo completo. | Los seis eventos mínimos existen y comparten correlación válida. |
| T-09 | Simular fallo de persistencia de evidencia. | La operación no se reporta como completada y expone `evidence_write_failed`. |
| T-10 | Verificar límites. | No se realizan llamadas de red, pagos, reputación, memoria avanzada ni dependencias nuevas. |

## 14. Criterios de aceptación

- Dos agentes pueden registrarse localmente con perfiles válidos y capacidades declaradas.
- Discovery encuentra un agente compatible por capacidad y versión.
- El kernel selecciona explícitamente un candidato, sin que invocation elija por su cuenta.
- Una tarea válida devuelve un resultado estructurado con `status`, `summary`, `limitations` y referencias de evidencia.
- Cada flujo exitoso conserva los seis eventos mínimos de evidencia.
- Los errores definidos son estructurados, no se ocultan y no producen estados exitosos falsos.
- Los módulos se sustituyen mediante contratos internos sin cambiar la coordinación del kernel.
- La aplicación sigue siendo una sola aplicación modular y no añade dependencias.
- Todas las pruebas de la sección 13 pasan.

## 15. Riesgos

| Riesgo | Mitigación dentro del sprint |
| --- | --- |
| Confundir esta referencia con el estándar AIP. | Etiquetar contratos como internos y conservar RFCs sin cambios. |
| Acoplar kernel a JSON o a agentes estáticos. | Dependencias por contrato; almacenamiento y agentes como adaptadores. |
| Convertir evidencia local en una promesa de integridad criptográfica. | Declarar el límite append-only local; no afirmar firma, inmutabilidad distribuida ni no repudio. |
| Ampliar el sprint hacia autenticación, pagos o red. | Mantener explícitamente los no objetivos y rechazar dependencias nuevas. |
| Registro de datos excesivos. | Guardar solo correlación y metadatos mínimos; no almacenar secretos. |

## 16. Archivos permitidos

La futura implementación de este sprint podrá modificar o crear únicamente:

```text
reference/kernel/**
reference/registry/**
reference/discovery/**
reference/invocation/**
reference/evidence/**
reference/web-console/**              # solo el adaptador local necesario para ejecutar el flujo
tests/sprint-001/**
planning/SPRINT-001.md
```

Si se requiere cualquier otro archivo, se detiene el trabajo y se solicita decisión.

## 17. Archivos prohibidos

Durante la implementación del sprint no se modifican:

```text
rfc/**
docs/foundation/**
docs/architecture/**
docs/protocol/**
MASTER-ROADMAP.md
Repository Blueprint.md
sdk/**
services/**
infrastructure/**
governance/**
```

Tampoco se añaden archivos de secretos, credenciales, datos personales, configuraciones cloud, contenedores, dependencias de terceros ni documentación que altere la especificación AIP.

## 18. Definition of Done

El Sprint 001 estará terminado cuando:

- Se cumplan todos los criterios de aceptación.
- Existan y pasen las pruebas de la sección 13.
- La revisión de alcance confirme que no se incluyó ningún no objetivo.
- No existan secretos ni dependencias nuevas.
- La documentación de planificación siga describiendo el comportamiento implementado.
- El cambio esté en una rama separada, con commit claro y PR draft.
- ChatGPT complete la revisión arquitectónica y Ricardo apruebe el merge.

## 19. Trabajo futuro no incluido

- Esquemas formales y vectores de conformidad de AIP Core.
- Firma, autenticación, delegación y revocación de permisos.
- Transporte HTTPS, idempotencia de entrega y reintentos.
- Descubrimiento federado, directorio opcional y políticas de confianza.
- Persistencia transaccional y registro tamper-evident.
- Segunda implementación independiente para validar interoperabilidad.
- SDK, API pública, Marketplace, reputación, pagos y memoria.

## 20. Preguntas o decisiones pendientes

1. ¿Los contratos internos deben expresarse primero como tipos del lenguaje elegido o como schemas independientes antes de la implementación? Recomendación: tipos internos mínimos en esta referencia; los schemas normativos pertenecen a un RFC y a conformance posterior.
2. ¿Qué mecanismo local de persistencia debe usarse durante el sprint? Recomendación: mantener un adaptador local simple, sin convertirlo en requisito del protocolo.
3. ¿Cómo se nombrarán definitivamente las capacidades y los códigos de error? Recomendación: usar nombres de prueba acotados en la referencia y elevar el registro normativo a un RFC separado.
4. ¿La interfaz web debe formar parte de la demostración del sprint? Recomendación: solo como adaptador de ejecución si no altera los límites del kernel; la validación principal debe poder ejecutarse sin UI.
