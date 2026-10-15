# Sprint 003 — NeuroNet Console UI

**Estado:** Propuesto; pendiente de revisión arquitectónica y aprobación del CEO
**Tipo:** Diseño de interfaz, sin implementación
**Base documental:** RFC 0009, Sprint 001 — Core Flow Validation y Sprint 002 — AIP Core Conformance Plan

## 1. Objetivo

Definir la primera experiencia visual de NeuroNet Console para que una persona comprenda en menos de cinco minutos qué es NeuroNet, qué agentes existen, qué capacidades ofrecen, qué tareas se ejecutaron, qué evidencia ocurrió y cuál es el estado de conformidad de AIP Core v0.1.

La Console es una interfaz de observabilidad y control local. No es un chatbot, Marketplace, panel de administración multi-tenant ni una declaración de que la referencia ya es AIP Core compatible.

## 2. Contexto

Sprint 001 ofrece un flujo local modular de registro, discovery, invocación y evidencia. La consola actual solo permite iniciar una tarea de referencia y revisar ejecuciones locales. Sprint 002 define esquemas, vectores y un runner de conformance; sus resultados deben poder explicarse visualmente sin que la UI altere el protocolo.

RFC 0009 separa el Core AIP de transporte, identidad criptográfica, evidencia verificable y producto. La UI debe conservar esa distinción: mostrar un estado local no equivale a certificar interoperabilidad, seguridad o una red distribuida.

## 3. Usuarios

| Usuario | Necesidad principal |
| --- | --- |
| Operador local | Ver salud de módulos, ejecutar una tarea local y revisar sus eventos. |
| Desarrollador de protocolo | Inspeccionar sobres, errores y resultados de validación AIP. |
| Revisor arquitectónico | Confirmar límites, trazabilidad, datos mock y conformance reproducible. |
| Persona nueva en NeuroNet | Entender el flujo y sus límites sin leer código. |

## 4. Casos de uso

1. Ver el estado resumido de Registry, Discovery, Invocation, Evidence y Conformance.
2. Explorar agentes locales, capacidades y disponibilidad antes de iniciar una tarea.
3. Ejecutar una tarea local con selección explícita de agente y capacidad.
4. Seguir la línea de tiempo, resultado, error o cancelación de una tarea.
5. Revisar evidencia append-only sin editarla ni revelar secretos.
6. Inspeccionar un mensaje AIP y distinguir error de esquema, semántico o de secuencia.
7. Consultar el último resultado de la suite de conformance y sus categorías.

## 5. Alcance

El futuro Sprint 003 implementará las pantallas, componentes y estados definidos aquí usando datos locales. La prioridad es una experiencia de escritorio clara que pueda consumir el núcleo de Sprint 001 y reportes locales de Sprint 002.

## 6. Fuera de alcance

- Autenticación, roles, multi-tenant, edición de agentes, pagos, Marketplace o SDK.
- Backend nuevo, transporte AIP, WebSockets, actualizaciones en tiempo real o nube.
- React Flow, visualización de grafos, proveedor externo de IA o llamadas de red.
- Ejecutar, modificar o publicar configuración desde Settings.
- Convertir la evidencia local en prueba criptográfica o afirmar certificación externa.

## 7. Arquitectura de información

```text
NeuroNet Console
├── Overview
├── Agents
├── Tasks
│   ├── New Task
│   └── Task Timeline
├── Evidence
├── AIP Inspector
├── Conformance
└── Settings (reservado)
```

La UI consume adaptadores locales de lectura. La composición visual no accede directamente a almacenamiento ni duplica reglas de registry, discovery, invocation, evidence o conformance. Todo dato visible MUST declarar una procedencia: `REAL`, `MOCK` o `DERIVED`.

## 8. Navegación

Sidebar permanente en escritorio con icono, texto y estado activo: **Overview**, **Agents**, **Tasks**, **Evidence**, **AIP Inspector**, **Conformance** y **Settings**. Settings se muestra deshabilitado con etiqueta “Próximamente”.

Topbar: breadcrumb, versión `aip/0.1`, indicador “Local reference”, selector futuro de tema y acción contextual primaria. No contendrá conversación, prompt global ni controles de producto comercial.

## 9. Pantallas

### 9.1 Dashboard / Overview

- Cinco status cards: Registry, Discovery, Invocation, Evidence y Conformance.
- Versión AIP, agentes registrados, tareas completadas, tareas fallidas y eventos recientes.
- Cada estado distingue `correcto`, `advertencia`, `error` e `inactivo`.
- Una tarjeta de límites declara: “Datos locales; no hay red, pagos, reputación ni identidad criptográfica”.
- Los eventos recientes enlazan a Task Timeline, Evidence Viewer o AIP Inspector.
- Cada métrica y estado incluye un chip de procedencia `REAL`, `MOCK` o `DERIVED`.

### 9.2 Agent Explorer

- Lista de agentes con nombre, `agent_id`, disponibilidad, versión AIP y capacidades.
- Filtros locales por capacidad y estado; sin ranking, precio ni reputación.
- Panel de detalle de solo lectura con endpoint local y capacidades declaradas.
- Acción “Iniciar tarea” preselecciona el agente y la capacidad en Nueva tarea.
- Empty state explica que no hay agentes registrados; un agente no puede editarse desde esta pantalla.

### 9.3 Nueva tarea

- Selector de agente y selector de capacidad compatible; ambos muestran una razón de incompatibilidad.
- Campos: objetivo obligatorio, referencias de entrada opcionales locales y resumen de selección.
- Validación antes de ejecutar: texto no vacío, agente disponible y capacidad declarada.
- Botón “Ejecutar tarea local”, estado de carga bloqueante y cancelación solo cuando el núcleo futuro la soporte.
- Resultado muestra `StructuredResult`; error muestra código seguro, resumen, recuperabilidad y enlace a evidencia disponible.
- Una confirmación modal pide confirmar la ejecución local antes de enviar la solicitud.

### 9.4 Task Timeline

- Tabla o línea temporal por `correlation_id`, con duración calculada y timestamps.
- Estados AIP visualizables: `task.request`, `task.accepted`, `task.result`, `task.error`, `task.cancel` y `protocol.error`.
- Muestra `task_id` cuando existe y explica por qué `protocol.error` no lo lleva.
- Las transiciones inválidas se señalan sin reescribir eventos previos.
- Los eventos internos de Sprint 001 (`agent.registered`, `discovery.queried`, `candidate.selected`, `task.invoked`, `task.result_received`) se etiquetan como evidencia local, no como mensajes AIP.

### 9.5 Evidence Viewer

- Lista ordenada append-only por correlación y fecha.
- Columnas: `correlation_id`, `invocation_id`, `operation_id`, tipo, actor, estado y fecha.
- Detalle: payload seguro, referencias y JSON de solo lectura.
- El actor se presenta como identidad local o lógica disponible; nunca se inventa identidad criptográfica.
- Redacción visible para secretos, credenciales, prompts internos o datos personales, si un adaptador futuro los detecta.

### 9.6 AIP Inspector

- Code viewer para envelope y payload JSON, con copiar y expandir/contraer secciones.
- Campos destacados: `aip_version`, `message_id`, `correlation_id`, `message_type`, sender, recipient y `task_id` cuando aplique.
- Extensiones `x-` separadas de los campos Core.
- Tres resultados independientes: validación de schema, validación semántica y validación de secuencia.
- Errores muestran código, campo, resumen seguro y enlace al vector o regla aplicable; no muestran stack trace.

### 9.7 Conformance Status

- Total de vectores, aprobados, fallidos y resultado general.
- Versión AIP, versión de AJV, versión de Node.js y fecha de última ejecución.
- Detalle por categoría: válidos, inválidos, secuencias e idempotencia.
- Consume exclusivamente el reporte local `conformance/reports/latest.json`; no ejecuta el runner, no modifica el reporte ni recalcula conformidad.
- Un fallo nunca se representa como aprobación parcial Core.
- Estado vacío si la suite no se ejecutó y error si el reporte no se puede leer.

## 10. Componentes obligatorios

| Componente | Uso y regla |
| --- | --- |
| Sidebar | Navegación persistente, colapsable en móvil. |
| Topbar | Contexto, versión y acciones del área actual. |
| Status card | Salud de módulos y explicación de límites. |
| Metric card | Métricas con fuente y periodo local explícitos. |
| Agent card | Resumen de agente sin edición ni ranking. |
| Task table | Filtra y abre tareas locales. |
| Event timeline | Orden, duración, IDs y transición. |
| Code viewer | JSON legible, copiable y sin edición. |
| JSON viewer | Árbol expandible para payload/evidencia segura. |
| Validation badge | `schema`, `semantic`, `sequence`, `pass`, `fail` o `not-run`. |
| Empty state | Próximo paso claro, sin ocultar ausencia de datos. |
| Loading state | Placeholder/skeleton y texto de operación local. |
| Error state | Código seguro, resumen, acción de recuperación local. |
| Confirmation modal | Confirma ejecución; nunca confirma acciones externas inexistentes. |
| Toast notifications | Éxito, advertencia o error breve y accesible. |

## 11. Estados de interfaz

Los estados de datos son explícitos: `loading`, `empty`, `ready`, `warning`, `error` y `not-run`. No se usa una tarjeta verde si la fuente es mock ni se deriva éxito de la ausencia de eventos.

La procedencia es obligatoria y visualmente distinguible en toda tarjeta, tabla, detalle y JSON: `REAL` usa etiqueta verde/azul sobria y describe su adaptador local; `MOCK` usa etiqueta gris y el texto “Demo data”; `DERIVED` usa etiqueta amarilla y enlaza a sus entradas o fórmula. El color no es el único indicador. Un dato `MOCK` MUST NOT aparecer como resultado real del núcleo ni alimentar una métrica presentada como evidencia.

Los badges mantienen texto además de color: verde “Correcto”, amarillo “Advertencia”, rojo “Error” y gris “Inactivo”. Los mensajes AIP y eventos internos se distinguen por etiqueta y leyenda.

## 12. Sistema visual

Tema oscuro como predeterminado: superficies grafito, borde tenue, tipografía sans legible y fuente monoespaciada solo para IDs/JSON. Color reservado para estado, nunca como decoración dominante. La jerarquía usa espaciado, contraste y agrupación; evita burbujas de chat, avatares conversacionales y gradientes de producto.

Tema claro queda reservado como variante futura, compartiendo tokens de estado, contraste y densidad. Los colores nunca son el único indicador semántico.

## 13. Accesibilidad

- Estructura semántica de encabezados, navegación y tablas.
- Navegación completa por teclado, foco visible y orden predecible.
- Contraste WCAG AA mínimo para texto y estados.
- Badges con texto, icono y descripción accesible.
- JSON y código con botón de copia anunciado por lector de pantalla.
- Modales con foco contenido, Escape y retorno de foco.
- Duraciones y fechas presentadas en texto comprensible además de formato relativo.

## 14. Responsive

| Tamaño | Comportamiento |
| --- | --- |
| Desktop (prioridad) | Sidebar fija, tarjetas en cuadrícula, timeline y detalle lateral. |
| Tablet | Sidebar compacta, dos columnas cuando haya espacio y tablas con columnas secundarias ocultables. |
| Móvil | Sidebar colapsada en menú, una columna, filtros en panel y JSON con desplazamiento horizontal controlado. |

La información crítica (`correlation_id`, estado, error, timestamp) no se oculta en móvil; las columnas de detalle pasan a panel expandible.

## 15. Modelo de datos de UI

La UI usa view models de solo lectura:

- `DataProvenance`: `kind` (`REAL`, `MOCK` o `DERIVED`), `source`, `generated_at` opcional y explicación segura. Es obligatorio en todos los view models.
- `ModuleStatus`: módulo, estado, mensaje seguro, fecha y `provenance`.
- `AgentView`: perfil `AgentRecord`, capacidades compatibles y `provenance`.
- `TaskView`: `correlation_id`, `task_id`, `invocation_id`, estado, duración, resultado, error seguro y `provenance`.
- `EvidenceView`: `EvidenceEvent`, actor visible, referencias, payload redactado y `provenance`.
- `AipMessageView`: envelope, extensiones, resultados schema/semántico/secuencia y `provenance`.
- `ConformanceReportView`: representación de solo lectura de `conformance/reports/latest.json`, con `aip_version`, `generated_at`, `status`, `total`, `passed`, `failed`, `runtime.node`, `runtime.ajv`, `categories`, `failures` y `provenance: REAL` cuando el reporte fue generado por la suite local.

Los IDs de Sprint 001 como `invocation_id` y `operation_id` permanecen como metadatos locales y no se presentan como sustitutos de `message_id` AIP.

## 16. Datos reales y mock

| Fuente | Estado inicial | Etiqueta UI |
| --- | --- | --- |
| Registry, discovery, invocación y evidencia de Sprint 001 | Local real de referencia al ejecutar el flujo. | `REAL` — “Local reference data”. |
| Agentes de referencia | Datos declarados locales. | `REAL` — “Reference agents”. |
| Resultados de conformance Sprint 002 | `conformance/reports/latest.json`, generado por la suite local. | `REAL` — “Local conformance report”. |
| Duración, contadores y agrupaciones calculadas desde entradas locales | Datos calculados, con insumos enlazados. | `DERIVED` — “Calculated locally”. |
| Tendencias, historial previo, actor enriquecido y datos vacíos | Mock solo para explorar estados de UI. | `MOCK` — “Demo data / not protocol evidence”. |

La UI debe mostrar la procedencia y fuente junto a cada métrica y no mezclar mock con evidencia sin etiqueta.

## 17. Integración con Sprint 001

El futuro adaptador de Console leerá los contratos internos del flujo: `AgentRecord`, `TaskInvocation`, `StructuredResult`, `ExecutionResponse` y `EvidenceEvent`. `kernel` sigue coordinando; la UI no selecciona implícitamente un agente ni persiste evidencia por su cuenta. La consola existente puede evolucionar como adaptador visual, sin cambiar responsabilidades de los módulos.

## 18. Integración con Sprint 002

La UI consume exclusivamente el contrato local de lectura `conformance/reports/latest.json`. El archivo contiene como mínimo `aip_version`, `generated_at`, `status`, `total`, `passed`, `failed`, `runtime.node`, `runtime.ajv`, `categories` y `failures`. La suite de Sprint 002 genera el reporte; la Console solo lo lee y presenta. AIP Inspector no reimplementa AJV ni reglas de secuencia, y Conformance Status no ejecuta, modifica ni recalcula conformidad. “Suite aprobada” sigue siendo diferente de “implementación externa certificada”.

## 19. Recomendación tecnológica

**Recomendación: reutilizar la consola web actual con JavaScript modular.**

| Criterio | React + TypeScript + Vite | JavaScript modular actual |
| --- | --- | --- |
| Complejidad | Añade build, tipos, dependencias y migración. | Mantiene servidor y módulos existentes. |
| Velocidad | Mejor para UI grande, pero requiere fundación nueva. | Más rápida para primera Console local. |
| Repositorio | No existe toolchain React/TS. | Compatible con Node y navegador actuales. |
| Mantenimiento | Beneficia equipos UI mayores. | Suficiente mientras haya pocas vistas y adaptadores claros. |
| Sprint 001/002 | Requiere nuevos límites y bundling. | Puede consumir adaptadores locales sin alterar el núcleo. |

La decisión no se basa en estética. React + TypeScript + Vite se reevaluará cuando el número de vistas, contribuyentes o contratos de UI justifique sus dependencias y pipeline.

## 20. Archivos previstos

La futura implementación podrá modificar solo lo necesario dentro de:

```text
reference/web-console/index.html
reference/web-console/styles.css
reference/web-console/app.js
reference/web-console/src/**
reference/web-console/server.mjs        # solo adaptadores locales de lectura
tests/sprint-003/**
conformance/reports/latest.json         # entrada generada por Sprint 002; solo lectura para Console
```

No modificará `reference/kernel/**`, `reference/registry/**`, `reference/discovery/**`, `reference/invocation/**`, `reference/evidence/**`, RFCs ni Sprint 001/002. Si se requiere una interfaz nueva desde esos módulos, se detiene y se solicita una decisión arquitectónica.

## 21. Casos de prueba futuros

1. Overview distingue todos los módulos y su fuente de datos.
2. Agents lista disponibilidad, versión y capacidades sin permitir edición.
3. Nueva tarea rechaza objetivo vacío y agente/capacidad incompatibles.
4. Ejecución local muestra resultado y evidencia sin fabricar mensajes AIP.
5. Timeline muestra IDs, duración y los seis tipos AIP cuando existan datos.
6. Evidence Viewer conserva orden y redacción de campos sensibles.
7. AIP Inspector distingue fallo schema, semántico y de secuencia.
8. Conformance muestra total, categorías, versiones y última ejecución desde reporte local.
9. Todo dato visible muestra `REAL`, `MOCK` o `DERIVED`; un mock nunca se presenta como resultado del núcleo.
10. Conformance lee `conformance/reports/latest.json` y muestra sus campos mínimos sin ejecutar runner ni recalcular resultados.
11. Un reporte faltante, inválido o desactualizado produce estado de error/advertencia seguro, no éxito.
12. Empty, loading y error states son accesibles y no se confunden con éxito.
13. Navegación funciona por teclado y sidebar colapsa en móvil.
14. No se realizan llamadas de red ni se agregan dependencias.

## 22. Criterios de aceptación

- Las siete pantallas y todos los componentes obligatorios están definidos.
- Overview permite entender límites, salud y fuentes locales en menos de cinco minutos.
- Los IDs y diferencias entre eventos locales/mensajes AIP son inequívocos.
- El diseño conserva `task_id` opcional/no aplicable según RFC 0009 y no inventa IDs.
- AIP Inspector y Conformance Status no afirman certificación inexistente.
- Todo dato mostrado declara procedencia `REAL`, `MOCK` o `DERIVED`, con texto y color distinguibles.
- Ningún dato `MOCK` se presenta como resultado real de Sprint 001 ni como evidencia.
- Conformance Status solo consume `conformance/reports/latest.json` y presenta todos sus campos mínimos sin recalcular ni modificarlo.
- El diseño es desktop-first, accesible y responsive.
- La recomendación tecnológica está justificada por complejidad, dependencias, mantenimiento e integración.
- No se incluye ningún elemento fuera de alcance.

## 23. Definition of Done

Sprint 003 estará listo para revisión cuando este documento sea el único cambio funcional, defina procedencia obligatoria y el contrato de reporte de conformance de solo lectura, cubra las secciones obligatorias, pase `git diff --check`, esté en rama separada con PR draft y reciba revisión arquitectónica antes de cualquier implementación de UI.

## 24. Riesgos

| Riesgo | Mitigación |
| --- | --- |
| Presentar mock como evidencia. | Etiqueta de fuente obligatoria y leyenda persistente. |
| UI reimplementa reglas de protocolo. | Adaptadores de lectura; validación vive en conformance. |
| La UI recalcula o altera conformidad. | Lee exclusivamente `conformance/reports/latest.json`; el runner es el único productor. |
| Reporte de conformance faltante, inválido o desactualizado. | Estado explícito `not-run`, advertencia o error; nunca éxito inferido. |
| Exposición de datos sensibles en JSON. | Payload seguro/redactado; nunca stack traces o secretos. |
| Confundir referencia local con estándar. | Badges “Local reference” y límites explícitos. |
| Sobrediseñar antes de validar uso. | JavaScript modular y alcance sin framework nuevo. |

## 25. Decisiones pendientes

1. Política de redacción y clasificación de datos antes de visualizar evidencia de terceros.
2. Semántica visual final de actor cuando exista identidad autenticada en una extensión futura.
3. Momento y criterios medibles para migrar a React + TypeScript + Vite.
4. Política de retención, historial y versionado de reportes de conformance más allá de `latest.json`.
