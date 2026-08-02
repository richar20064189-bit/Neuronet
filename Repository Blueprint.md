# Repository Blueprint

**Proyecto:** NeuroNet  
**Estado:** Diseño arquitectónico; no crea ni mueve código  
**Audiencia:** Ingeniería, seguridad, producto, estándares, operaciones y futuros implementadores externos  
**Horizonte:** 20 años / 500+ ingenieros

## 1. Propósito

Este documento define la estructura futura del repositorio NeuroNet. Su objetivo no es organizar archivos por conveniencia; es proteger las fronteras entre:

1. **AIP**, el estándar abierto de interoperabilidad.
2. **Productos NeuroNet**, que compiten por experiencia y operación.
3. **Servicios opcionales**, que una organización puede reemplazar u operar por sí misma.
4. **Implementaciones de referencia**, que prueban el estándar sin convertirse en él.

El repositorio debe permitir que cientos de equipos trabajen sin que un cambio de interfaz web, SDK, servicio administrado o experimento cambie silenciosamente el protocolo.

## 2. Principios de organización

1. **El estándar no vive dentro del producto.** La especificación AIP no depende de la aplicación NeuroNet, Marketplace, pagos ni un proveedor de IA.
2. **Un bounded context tiene dueño, contrato y datos propios.** No se crean servicios por tablas, pantallas o tecnologías.
3. **La dependencia apunta hacia el dominio.** Interfaces, infraestructura, modelos de IA, bases de datos y transportes son adaptadores; no son el centro del sistema.
4. **Una carpeta expresa una frontera.** Si una carpeta no tiene responsabilidad, propietario y criterio de entrada, no debe existir.
5. **Código, especificación, evidencia y operación no se mezclan.** Cada uno tiene revisión, ciclo de vida y seguridad distintos.
6. **Ningún servicio central es requisito de AIP.** Un directorio, relay, trust service o gateway puede ser útil, pero debe ser reemplazable.
7. **La raíz se mantiene pequeña.** Un nuevo dominio entra bajo una frontera existente hasta que tenga una razón demostrable para independizarse.

## 3. Estructura canónica futura

> Esta es la estructura objetivo. No debe crearse vacía de una sola vez. Cada carpeta se activa solo cuando cumple sus criterios de entrada definidos más adelante.

```text
NeuroNet/
├── .github/
├── .ai/
├── docs/
├── standards/
├── products/
├── services/
├── sdk/
├── reference/
├── examples/
├── tests/
├── tooling/
├── infrastructure/
├── observability/
├── research/
├── governance/
├── scripts/
├── CONTRIBUTING.md
├── CODEOWNERS
├── SECURITY.md
├── REPOSITORY-BLUEPRINT.md
└── README.md
```

## 4. Responsabilidad de cada carpeta raíz

| Carpeta | Propósito | Puede contener | No puede contener | Responsable principal |
| --- | --- | --- | --- | --- |
| `.github/` | Automatización colaborativa y controles de contribución. | Workflows, plantillas, ownership, políticas de PR. | Lógica de dominio o secretos. | Developer Productivity + Security. |
| `.ai/` | Reglas para asistentes de IA que colaboran en el repositorio. | Guardrails, prompts de revisión, políticas de contexto. | Fuente de verdad del protocolo. | Architecture Council. |
| `docs/` | Documentación de NeuroNet como organización y productos. | Estrategia, ADRs, arquitectura de productos, guías, diagramas. | Especificación normativa AIP. | Documentation + dueños de dominio. |
| `standards/` | Especificaciones AIP abiertas y sus pruebas de conformidad. | RFCs, schemas, perfiles, vectores, BCPs. | Código de un producto NeuroNet. | AIP Maintainers. |
| `products/` | Productos con marca NeuroNet. | Console, portal, Marketplace opcional, experiencia de usuario. | Reglas normativas de AIP. | Product Engineering. |
| `services/` | Servicios desplegables opcionales y bounded contexts operativos. | Servicios, contratos, migraciones, despliegue local del servicio. | UI de producto o SDKs genéricos. | Domain Owners. |
| `sdk/` | Librerías de desarrollador, herramientas de conformidad y codegen. | SDK por lenguaje, validadores, CLI. | Lógica privada del Marketplace. | Developer Experience. |
| `reference/` | Implementaciones didácticas y compatibles de AIP. | Agentes de referencia, relay de referencia, perfiles de ejemplo. | Única implementación “oficial” obligatoria. | Protocol Engineering. |
| `examples/` | Ejemplos completos, pequeños y ejecutables. | Flujos de bajo riesgo, integraciones ficticias, tutoriales. | Datos reales, secretos o lógica de producción. | Developer Experience. |
| `tests/` | Pruebas transversales e independientes de un paquete. | Conformance, integración, seguridad, rendimiento, chaos. | Pruebas unitarias internas de un servicio. | Quality Engineering. |
| `tooling/` | Herramientas compartidas de ingeniería. | Generadores, linters, validadores de schemas, release tooling. | Dependencias de dominio de negocio. | Developer Productivity. |
| `infrastructure/` | Infraestructura declarativa, entornos y políticas de plataforma. | IaC, módulos, redes, secretos referenciados, políticas. | Credenciales reales o lógica de aplicación. | Platform Engineering. |
| `observability/` | SLOs, dashboards, alertas y runbooks. | Definiciones de métricas, tracing, alertas, runbooks. | Logs de usuarios o datos de tareas. | SRE. |
| `research/` | Investigación aislada y con fecha de expiración. | Spikes, benchmarks, hipótesis, resultados. | Código de producción sin promoción formal. | Research Lead. |
| `governance/` | Procesos operables de gobernanza e interacciones comunitarias. | Charter, grupos de trabajo, procesos de release, IPR. | Copias de RFCs o documentación de producto. | Governance Council. |
| `scripts/` | Automatización mínima de repositorio. | Bootstrap, verificación, tareas de mantenimiento. | Herramientas reutilizables complejas; van en `tooling/`. | Developer Productivity. |

## 5. Estructura de `docs/`

`docs/` explica el proyecto NeuroNet; no define reglas normativas de AIP.

```text
docs/
├── foundation/
├── architecture/
│   ├── product/
│   ├── platform/
│   └── reference/
├── decisions/
├── security/
├── governance/
├── ecosystem/
├── business/
├── product/
├── roadmap/
├── operations/
├── diagrams/
└── glossary/
```

### Reglas

- `foundation/` guarda misión, visión, principios y límites de NeuroNet.
- `architecture/` describe productos y operaciones NeuroNet. Si una frase usa **MUST**, **SHOULD** o define interoperabilidad, debe vivir en `standards/`.
- `decisions/` contiene ADRs inmutables: contexto, decisión, consecuencias y estado.
- `security/` contiene modelos de amenaza, políticas y guías organizacionales; el contrato AIP de seguridad vive en `standards/aip/authz/`.
- `diagrams/` contiene fuentes versionables de diagramas, no imágenes editadas manualmente.

## 6. Estructura de `standards/`

Esta es la carpeta más importante. Debe poder extraerse y publicarse sin los productos NeuroNet.

```text
standards/
├── aip/
│   ├── charter/
│   ├── core/
│   ├── authz/
│   ├── task/
│   ├── transport/
│   ├── capability/
│   ├── discovery/
│   ├── context/
│   ├── evidence/
│   ├── trust/
│   ├── economics/
│   ├── profiles/
│   └── registry/
├── rfcs/
│   ├── draft/
│   ├── accepted/
│   ├── rejected/
│   ├── superseded/
│   └── templates/
├── schemas/
├── test-vectors/
├── conformance/
├── bcp/
└── releases/
```

### Módulos AIP

| Módulo | Responsabilidad | Dependencias permitidas |
| --- | --- | --- |
| `core/` | Envelope, correlación, versión, errores y reglas de compatibilidad. | Ninguna extensión. |
| `authz/` | Principals, grants, delegación, audiencia, expiración y revocación. | `core/`. |
| `task/` | Estados de tarea y subtarea, cancelación, resultados. | `core/`, opcionalmente `authz/`. |
| `transport/` | Perfiles de entrega, acuse, reintentos y streaming. | `core/`. |
| `capability/` | Manifiesto de agente, entradas, salidas, riesgo y límites. | `core/`. |
| `discovery/` | Consulta y respuesta de directorios opcionales. | `capability/`; nunca obligatorio para `task/`. |
| `context/` | Referencias de artefacto, memoria, consentimiento y retención. | `core/`, `authz/`. |
| `evidence/` | Procedencia, revisión y evidencia de resultado. | `core/`, `task/`. |
| `trust/` | Attestations y políticas de confianza intercambiables. | `capability/`, `authz/`. |
| `economics/` | Cotización y autorización económica opcional. | `core/`, `authz/`, `task/`. |

### Forma obligatoria de una especificación

```text
standards/aip/<module>/
├── README.md              # propósito, alcance y versiones soportadas
├── specification.md       # lenguaje normativo
├── schemas/               # schemas de mensaje versionados
├── examples/              # ejemplos legibles, no normativos
├── test-vectors/          # entradas y salidas verificables
├── compatibility.md       # compatibilidad y deprecación
└── security.md            # amenazas y obligaciones del módulo
```

No se acepta una extensión AIP que no tenga especificación, schema, test vectors, responsable y análisis de seguridad.

## 7. Estructura de `products/`

`products/` contiene experiencias que NeuroNet vende u opera. Puede adoptar AIP, pero no define AIP.

```text
products/
├── console/                # administración para organizaciones
├── personal-agent/         # experiencia opcional de agente personal
├── directory/              # directorio/Marketplace NeuroNet opcional
├── developer-portal/       # documentación, cuentas y conformance
└── managed-gateway/        # producto de conectividad administrada
```

Cada producto debe declarar qué módulos AIP implementa y qué extensiones privadas usa. Las extensiones privadas no pueden usar el namespace AIP ni bloquear interoperabilidad básica.

## 8. Estructura de `services/`

Un servicio es un bounded context desplegable con datos, contrato, dueño y SLO. No se crean servicios por moda ni se convierten en requisitos de AIP.

```text
services/
├── authorization/          # emisión y evaluación de grants, opcionalmente administrado
├── policy/                 # evaluación de políticas de confianza y riesgo
├── directory/              # índice opcional de capacidades
├── relay/                  # entrega administrada y asincronía opcional
├── artifact/               # referencias y almacenamiento de artefactos autorizado
├── evidence/               # registro de evidencia y auditoría de producto
├── metering/               # medición; no es motor de pagos
├── billing/                # facturación de productos NeuroNet
└── connector-gateway/      # aislamiento de conectores de alto riesgo
```

### Servicios que **no** deben existir como requisito del protocolo

- Un `identity` central obligatorio.
- Un `orchestrator` global.
- Un Marketplace único.
- Una base de datos común de todos los agentes.
- Un servicio de memoria compartida por defecto.
- Un procesador de pagos en el núcleo de AIP.

### Plantilla Clean Architecture para un servicio

```text
services/<bounded-context>/
├── README.md
├── domain/                 # entidades, value objects, invariantes, eventos de dominio
├── application/            # casos de uso, puertos, comandos y consultas
├── contracts/              # API pública, AIP adapters, schemas y compatibilidad
├── adapters/
│   ├── inbound/            # HTTP, AIP, jobs, CLI
│   └── outbound/           # DB, colas, KMS, proveedores externos
├── infrastructure/         # composición, configuración y runtime
├── migrations/             # evolución de datos propia del servicio
├── test/                   # unitarias, contrato y componentes
└── deploy/                 # manifiestos específicos del servicio
```

Regla de dependencia: `domain` no importa de `application`, `adapters` ni `infrastructure`; `application` depende de `domain`; adaptadores implementan puertos definidos hacia adentro.

## 9. Estructura de `sdk/`

```text
sdk/
├── conformance-kit/        # validador y runner independiente del lenguaje
├── typescript/
├── python/
├── go/
├── codegen/
├── fixtures/
└── documentation/
```

El orden importa: primero `conformance-kit`, luego un SDK de referencia. Ningún SDK puede definir una semántica que no exista en `standards/`.

Cada SDK debe separar:

```text
sdk/<language>/
├── core/                   # envelope, schema y compatibilidad
├── authz/                  # validación de grants
├── task/                   # contratos de tarea
├── transport/              # adaptadores de transporte
├── testing/                # fixtures y simuladores
└── examples/               # ejemplos específicos del lenguaje
```

## 10. Estructura de `reference/` y `examples/`

```text
reference/
├── agents/
│   ├── coordinator/
│   ├── researcher/
│   └── software-planner/
├── relay/
├── authorization-evaluator/
└── federation-sandbox/

examples/
├── direct-agent-to-agent/
├── delegated-low-risk-task/
├── cancellation-and-revocation/
├── cross-organization-task/
└── evidence-and-review/
```

Las implementaciones de `reference/` demuestran la especificación; no tienen privilegios semánticos. Un cambio de referencia no cambia AIP sin RFC aceptado.

## 11. Estructura de pruebas, tooling y operación

```text
tests/
├── conformance/            # prueba modules AIP contra schemas y vectores
├── interoperability/       # dos implementaciones, dos procesos o dos equipos
├── integration/            # contratos entre servicios NeuroNet
├── security/               # replay, confusión de autoridad, revocación, abuso
├── performance/            # carga, cuotas y backpressure
└── chaos/                  # red, fallos parciales y recuperación

tooling/
├── schema-validator/
├── conformance-runner/
├── release-manager/
├── doc-generator/
└── security-scanners/

infrastructure/
├── modules/
├── environments/
│   ├── local/
│   ├── sandbox/
│   ├── staging/
│   └── production/
├── policies/
└── bootstrap/

observability/
├── slos/
├── dashboards/
├── alerts/
├── tracing/
├── runbooks/
└── incident-templates/
```

`deployment/` no existe como raíz separada: la infraestructura y el despliegue pertenecen a `infrastructure/` y, cuando sea necesario, al servicio específico. Esto evita dos fuentes de verdad.

## 12. Investigación y experimentos

```text
research/
├── proposals/
├── experiments/
│   └── <experiment-name>/
│       ├── hypothesis.md
│       ├── method.md
│       ├── results.md
│       └── expiry.md
├── benchmarks/
└── archived/
```

Todo experimento debe tener hipótesis, dueño, fecha de expiración y criterio de promoción. El código experimental no puede importar directamente a productos, servicios, SDKs ni estándares.

## 13. Gobernanza, propietarios y permisos de modificación

| Área | Puede modificar | Revisión obligatoria |
| --- | --- | --- |
| `standards/aip/core` y `authz` | AIP Maintainers | Security Lead + Architecture Council + proceso RFC. |
| `standards/schemas` y `test-vectors` | Protocol Engineering | Conformance Maintainer. |
| `products/` | Equipos de producto | Domain Owner + Security si consume datos o permisos. |
| `services/<context>` | Equipo dueño del contexto | Dueño del contrato + SRE + Security según riesgo. |
| `sdk/` | Developer Experience | AIP Maintainer + conformance automático. |
| `infrastructure/production` | Platform Engineering | SRE + Security + control de cambios. |
| `observability/` | SRE y dueños de servicio | Dueño de servicio. |
| `governance/` | Governance Council | Proceso público definido por charter. |
| `research/` | Equipo investigador | Research Lead; promoción requiere ADR/RFC. |

`CODEOWNERS` debe reflejar esta tabla. Ningún bot ni asistente de IA puede modificar `standards/`, `governance/`, esquemas de seguridad o infraestructura productiva sin revisión humana explícita.

## 14. Cuándo crear una carpeta nueva

Una carpeta nueva requiere una propuesta breve que responda:

1. ¿Qué responsabilidad única representa?
2. ¿Cuál es su bounded context y qué lenguaje ubicuo usa?
3. ¿Quién es dueño y qué equipo la opera?
4. ¿Qué contratos expone y quién los consume?
5. ¿Qué datos posee y quién puede acceder a ellos?
6. ¿Qué dependencia existente evita o qué acoplamiento reduce?
7. ¿Por qué no puede vivir como módulo de una carpeta existente?
8. ¿Cuál es el criterio para retirar, fusionar o no crear esta frontera?

La aprobación requiere un ADR; para un módulo AIP requiere RFC además de ADR.

## 15. Cuándo **no** crear una carpeta nueva

No se crea una carpeta para:

- una pantalla, endpoint o tabla;
- una tecnología, framework o proveedor;
- una persona o equipo temporal;
- un agente específico que aún no tiene contrato reutilizable;
- una hipótesis que no pasó por `research/`;
- “microservicios” anticipados;
- pagos, memoria, identidad o Marketplace solo porque parecen estratégicos;
- una copia de documentación existente bajo otro nombre.

La complejidad organizacional es deuda. Una carpeta vacía es una promesa de mantenimiento futuro.

## 16. Relaciones entre las áreas

```mermaid
flowchart LR
    STD["standards/"] --> SDK["sdk/"]
    STD --> REF["reference/"]
    STD --> TEST["tests/conformance"]
    SDK --> PROD["products/"]
    SDK --> SVC["services/"]
    REF --> TEST
    SVC --> INFRA["infrastructure/"]
    SVC --> OBS["observability/"]
    PROD --> SVC
    DOCS["docs/"] --> PROD
    GOV["governance/"] --> STD
    RESEARCH["research/"] --> DOCS
    RESEARCH --> STD
```

Las flechas representan dependencia de conocimiento, no dependencia de despliegue. `products/` y `services/` pueden adoptar AIP; `standards/` nunca depende de ellos.

## 17. Migración desde la estructura actual

| Activo actual | Destino futuro | Acción |
| --- | --- | --- |
| `docs/foundation/` | `docs/foundation/` | Mantener. |
| `docs/architecture/` | `docs/architecture/product/` y `docs/architecture/platform/` | Reclasificar según describa producto o infraestructura opcional. |
| `docs/protocol/` y `rfc/` | `standards/aip/` y `standards/rfcs/draft/` | Mover solo después de crear el AIP Charter. |
| `docs/marketplace/` | `docs/product/directory/` | Tratar como producto/directorio opcional. |
| `docs/platform/sdk` y `api` | `docs/product/` o `standards/` según sean API de producto o contrato AIP. | Separar semántica. |
| `apps/web/` | `products/personal-agent/` o `reference/federation-sandbox/` | Decidir si es producto o demo; no ambos. |
| `MASTER-ROADMAP.md` | `docs/roadmap/` | Mantener como documento rector de transición. |

No se debe ejecutar esta migración masiva hasta que RFC 0009 defina los límites oficiales. Primero se diseña; luego se mueve con trazabilidad de historial.

## 18. Primeras carpetas que sí deben activarse

La estructura completa no se crea ahora. Para la siguiente etapa bastan estas fronteras:

```text
standards/
├── aip/
│   ├── charter/
│   ├── core/
│   ├── authz/
│   └── task/
├── rfcs/draft/
├── schemas/
├── test-vectors/
└── conformance/

docs/
├── decisions/
├── security/
└── roadmap/

reference/
└── federation-sandbox/
```

Estas carpetas existen para resolver el P0 del MASTER ROADMAP: definir un núcleo pequeño, verificable y adoptable antes de ampliar productos o servicios.

## 19. Criterio de éxito del blueprint

La estructura será correcta cuando un nuevo ingeniero pueda responder sin preguntar:

- qué parte es estándar y cuál es producto;
- qué equipo es dueño de cada cambio;
- qué contratos no se pueden romper;
- dónde se escriben las decisiones;
- cómo se prueba interoperabilidad;
- cómo se evita que NeuroNet se convierta en un punto central obligatorio.

Si la estructura no responde esas preguntas, debe simplificarse antes de crecer.
