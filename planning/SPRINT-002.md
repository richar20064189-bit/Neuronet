# Sprint 002 — AIP Core Conformance Plan

**Estado:** Propuesto; pendiente de revisión arquitectónica y aprobación del CEO
**Tipo:** Planificación de interoperabilidad y conformance
**Base documental:** RFC 0009 — AIP Core v0.1; Sprint 001 — Core Flow Validation

## 1. Objetivo

Hacer que AIP Core v0.1 sea verificable de manera independiente mediante esquemas formales, vectores de prueba públicos y una suite de conformance reproducible.

El resultado del sprint será un diseño implementable para que una implementación propia o de terceros pueda determinar si cumple AIP Core v0.1. Este sprint no publica aún los esquemas ni implementa el ejecutor de pruebas.

## 2. Contexto

RFC 0009 define el sobre Core, ocho tipos de mensaje, reglas de idempotencia, errores, ciclo de vida y requisitos de conformance. También exige vectores públicos, pero aún no existen artefactos legibles por máquina que permitan validar esos requisitos de forma uniforme.

Sprint 001 valida un flujo modular local y deja claro que una referencia no equivale por sí sola a un estándar interoperable. La siguiente unidad de trabajo debe convertir las reglas normativas ya aprobadas en un plan preciso de validación, sin reinterpretar el RFC ni acoplar AIP a NeuroNet, a un lenguaje, a un transporte o a un producto.

## 3. Alcance

Este sprint diseña, sin implementar, los siguientes elementos:

- Esquemas JSON oficiales para el sobre AIP Core y los payloads de sus ocho mensajes.
- Organización de directorios para esquemas, vectores, fixtures, documentación de conformance y herramientas futuras.
- Suite pública de pruebas de conformidad, independiente de una implementación de referencia.
- Formato y taxonomía de vectores positivos, negativos y de secuencia.
- Reglas de versionado de esquemas y compatibilidad hacia atrás.
- Proceso verificable para que un tercero declare y demuestre compatibilidad con AIP Core v0.1.
- Plan de implementación posterior, dividido en entregables pequeños y revisables.

Los ocho tipos Core que cubrirá el diseño son:

1. `capability.query`
2. `capability.result`
3. `task.request`
4. `task.accepted`
5. `task.result`
6. `task.error`
7. `task.cancel`
8. `protocol.error`

## 4. Fuera de alcance

Este sprint no incluye:

- Escribir JSON Schema, fixtures, código de validación, CLI, SDK o runner de conformance.
- Cambiar RFC 0009 u otros RFC, incluida la semántica de campos, errores o transiciones.
- Cambiar la implementación de Sprint 001, sus módulos o la consola web.
- Definir un transporte obligatorio, reintentos de red, streaming, callbacks o entrega distribuida.
- Definir firmas, autenticación, permisos, criptografía, identidad descentralizada o canonización criptográfica.
- Definir extensiones de Evidence, pagos, reputación, marketplace, memoria o discovery federado.
- Publicar una certificación comercial, cobrar por una certificación o crear una autoridad central de aprobación.
- Optimizar para escala, añadir dependencias o desplegar infraestructura.

## 5. Casos de uso

### CU-01 — Implementador valida un mensaje aislado

Un desarrollador crea un mensaje `task.request` y lo valida contra el esquema del sobre y el esquema de su payload. La validación identifica campos obligatorios ausentes, tipos inválidos o una combinación no permitida de `message_type` y `task_id`.

### CU-02 — Implementador valida una secuencia de tarea

Un proveedor procesa un vector con `task.request`, `task.accepted` y `task.result`. La suite comprueba que se mantienen `correlation_id` y `task_id`, y que las transiciones son válidas según RFC 0009.

### CU-03 — Implementador rechaza un mensaje no conforme

Un mensaje con `aip_version` incompatible o un `message_id` reutilizado con contenido distinto produce el error Core que RFC 0009 establece. Los vectores negativos verifican la forma segura de `protocol.error` o `task.error` cuando corresponda.

### CU-04 — Tercero declara compatibilidad verificable

Una organización ejecuta la suite pública sin modificar sus vectores oficiales, conserva el informe generado y publica una declaración que identifica AIP Core v0.1, versión del ejecutor y perfiles opcionales usados. La declaración no afirma compatibilidad con extensiones no probadas.

### CU-05 — Evolución compatible

Una versión futura añade un campo opcional reconocido o un esquema menor compatible. Los consumidores de `aip/0.1` continúan procesando los campos Core sin interpretar semántica nueva como si fuera parte del Core original.

## 6. Arquitectura de conformance propuesta

La futura conformance se organiza en cuatro capas separadas:

```text
Especificación normativa (RFC 0009)
            ↓
Esquemas declarativos (sobre y payloads)
            ↓
Vectores públicos (mensajes y secuencias esperadas)
            ↓
Runner independiente (informe reproducible)
```

- **RFC 0009:** fuente normativa de significado. Los esquemas y vectores no pueden modificarla silenciosamente.
- **Esquemas:** validan estructura, tipos, campos obligatorios y restricciones locales expresables de forma declarativa.
- **Vectores:** validan ejemplos concretos, errores y secuencias observables que no caben completamente en un esquema aislado.
- **Runner:** ejecuta los vectores contra un adaptador de implementación y produce resultados; no impone arquitectura, lenguaje, almacenamiento ni transporte.

El diseño debe diferenciar explícitamente tres validaciones:

1. **Sintáctica:** sobre y payload cumplen el esquema aplicable.
2. **Semántica Core:** tipo de mensaje, `task_id`, códigos de error, correlación e idempotencia cumplen RFC 0009.
3. **De secuencia:** las transiciones y respuestas de una interacción son válidas.

## 7. Organización de directorios propuesta

La implementación futura debe crear un árbol separado de la aplicación de referencia:

```text
specs/
└── aip-core/
    └── v0.1/
        ├── schemas/
        │   ├── envelope.schema.json
        │   ├── messages/
        │   └── common/
        ├── test-vectors/
        │   ├── valid/
        │   ├── invalid/
        │   ├── sequences/
        │   └── idempotency/
        ├── fixtures/
        ├── conformance/
        │   ├── manifest.json
        │   ├── requirements.md
        │   └── reporting.md
        └── README.md
tools/
└── aip-conformance/
    ├── runner/
    └── adapters/
```

Propósito de cada área:

| Directorio | Propósito | Regla de contenido |
| --- | --- | --- |
| `schemas/` | Contratos JSON Schema del Core. | Un archivo no define semántica fuera de RFC 0009. |
| `schemas/common/` | Reglas estructurales reutilizables. | No contiene payloads de extensiones. |
| `schemas/messages/` | Un esquema de payload por tipo Core. | Los ocho tipos tienen cobertura explícita. |
| `test-vectors/valid/` | Mensajes aislados que deben aceptarse. | Deben ser autocontenidos y deterministas. |
| `test-vectors/invalid/` | Mensajes que deben rechazarse. | Declaran el error esperado sin secretos. |
| `test-vectors/sequences/` | Interacciones ordenadas de tarea y cancelación. | Declaran entradas, salidas y estado esperado. |
| `test-vectors/idempotency/` | Duplicados equivalentes y conflictos. | Fijan la equivalencia JSON de RFC 0009. |
| `fixtures/` | Datos compartidos no secretos. | No son evidencia real ni credenciales. |
| `conformance/` | Manifiesto de suite, requisitos y formato de informe. | No contiene lógica de producto. |
| `tools/aip-conformance/` | Runner y adaptadores futuros. | Debe poder reemplazarse sin cambiar vectores. |

## 8. Archivos futuros previstos

El sprint solo planifica los siguientes archivos futuros; no los crea:

```text
specs/aip-core/v0.1/schemas/envelope.schema.json
specs/aip-core/v0.1/schemas/messages/capability.query.schema.json
specs/aip-core/v0.1/schemas/messages/capability.result.schema.json
specs/aip-core/v0.1/schemas/messages/task.request.schema.json
specs/aip-core/v0.1/schemas/messages/task.accepted.schema.json
specs/aip-core/v0.1/schemas/messages/task.result.schema.json
specs/aip-core/v0.1/schemas/messages/task.error.schema.json
specs/aip-core/v0.1/schemas/messages/task.cancel.schema.json
specs/aip-core/v0.1/schemas/messages/protocol.error.schema.json
specs/aip-core/v0.1/test-vectors/**
specs/aip-core/v0.1/conformance/**
tools/aip-conformance/**
```

`envelope.schema.json` deberá cubrir las reglas comunes. Los esquemas de cada mensaje deberán validar su payload y la regla de `task_id` aplicable. Ningún esquema de Core incluirá campos de Marketplace, pagos, reputación, memoria, identidad criptográfica ni transporte.

## 9. Diseño de esquemas JSON

La próxima implementación debe elegir y documentar una única versión estable de JSON Schema antes de publicar los archivos. La selección debe tener soporte amplio en validadores y ser declarada en el manifiesto de conformance.

Los esquemas deberán:

- Validar los campos obligatorios del sobre: `aip_version`, `message_id`, `correlation_id`, `message_type`, `sent_at`, `sender`, `recipient` y `payload`.
- Aplicar la regla de `task_id` por tipo de mensaje definida en RFC 0009.
- Validar los payloads de los ocho mensajes iniciales.
- Distinguir `task.error`, que requiere `task_id`, de `protocol.error`, que no lo permite.
- Representar solo restricciones que el esquema pueda evaluar objetivamente.
- Usar referencias internas versionadas para elementos comunes, sin crear dependencia con código de referencia.

Los esquemas no deberán intentar codificar por sí solos:

- deduplicación por `message_id`;
- comparación semántica de mensajes JSON;
- conservación de correlación entre mensajes;
- orden de una secuencia;
- autorización o autenticación;
- disponibilidad real de agentes;
- existencia, acceso o integridad de una referencia de evidencia.

Estas reglas se probarán mediante vectores y el runner.

## 10. Estructura de vectores de prueba

Cada vector futuro deberá ser un documento JSON versionado y autocontenido con, como mínimo:

| Campo | Propósito |
| --- | --- |
| `vector_id` | Identificador estable y único del vector. |
| `suite_version` | Versión de la suite que lo publica. |
| `aip_version` | Perfil Core al que aplica, inicialmente `aip/0.1`. |
| `category` | `valid`, `invalid`, `sequence` o `idempotency`. |
| `requirement_ids` | Requisitos de RFC 0009 cubiertos. |
| `description` | Explicación humana breve, sin reemplazar el requisito normativo. |
| `input` | Mensaje o secuencia de mensajes de entrada. |
| `expected` | Aceptación, rechazo, salida o transición esperada. |

Los vectores negativos añadirán `expected_error` con tipo de mensaje, código Core y las reglas relevantes de `task_id`. Los vectores de secuencia declararán el orden esperado y si la transición es terminal. Los vectores de idempotencia incluirán el par de mensajes que debe considerarse equivalente o conflictivo; deberán preservar la regla de RFC 0009 sobre orden de propiedades JSON, whitespace, arreglos y campos de transporte externos.

Cada vector debe ser determinista: no dependerá de tiempo real, red, credenciales, IA, datos externos, orden no definido ni estado persistente de una ejecución anterior.

## 11. Suite pública de conformance

La futura suite deberá ser pública, versionada y ejecutable por cualquier tercero. Debe permitir que una implementación conecte un adaptador mínimo que reciba mensajes AIP y devuelva las respuestas observables, sin revelar internals ni obligarla a adoptar el código de NeuroNet.

La suite debe informar, por requisito y por vector:

- identificador del vector;
- versión de la suite;
- versión AIP objetivo;
- resultado: `pass`, `fail` o `not-supported`;
- salida observada o razón segura de fallo;
- fecha de ejecución;
- identificación declarada de la implementación y su versión.

`not-supported` no podrá contar como aprobación para requisitos MUST de AIP Core. El informe no debe contener secretos, prompts internos, tokens, trazas de pila ni datos personales.

La suite deberá mantener separadas:

- **conformance Core obligatoria**, basada solo en RFC 0009;
- **perfiles opcionales**, por ejemplo transporte o seguridad, que se publicarán como extensiones independientes;
- **pruebas de interoperabilidad**, que podrán comparar dos implementaciones, pero no sustituirán los vectores de Core.

## 12. Reglas de versionado de esquemas

La ruta de un esquema representa el perfil AIP al que aplica: `specs/aip-core/v0.1/`. La suite y cada vector también deben declarar su propia versión para permitir correcciones editoriales sin fingir cambios de protocolo.

Reglas propuestas:

1. Un cambio que altera campos Core obligatorios, significado, transiciones o códigos Core MUST requerir una nueva versión de AIP y un nuevo árbol de esquemas.
2. Corregir un error editorial de esquema sin alterar su conjunto de mensajes válidos MAY aumentar la versión de la suite, no la de AIP.
3. Añadir un vector, sin cambiar los requisitos que cubre, MAY aumentar la versión de la suite y debe documentar la motivación.
4. Añadir un campo opcional solo es compatible si RFC o una extensión define que los receptores pueden ignorarlo sin alterar semántica Core.
5. Los esquemas de extensiones deben vivir fuera de `aip-core/v0.1/` y no cambiar el significado de un campo Core.
6. Una implementación debe declarar por separado: versión AIP, versión de la suite ejecutada y perfiles opcionales soportados.

## 13. Estrategia de compatibilidad hacia atrás

La compatibilidad hacia atrás se tratará como una propiedad explícita, no como una suposición.

- Un receptor `aip/0.1` MUST rechazar una `aip_version` incompatible con `protocol.error` cuando sea posible responder AIP.
- Campos Core desconocidos o contradictorios no deben aceptarse parcialmente.
- Campos opcionales desconocidos MAY ignorarse solo si RFC 0009 permite que no alteren la semántica Core.
- Los mensajes válidos de un perfil anterior solo se considerarán compatibles cuando su versión AIP sea soportada explícitamente; la ruta de un esquema no autoriza compatibilidad implícita.
- Las extensiones deben declararse fuera del sobre Core o como campos opcionales definidos por una especificación de extensión compatible; nunca deben convertir una dependencia externa en requisito de Core.
- La suite deberá mantener vectores de regresión para impedir que una actualización acepte indebidamente versiones incompatibles o cambie la semántica de `task_id`, `correlation_id` o `message_id`.

## 14. Conformance y declaración de terceros

Un tercero podrá declarar “AIP Core v0.1 compatible” solo después de satisfacer los requisitos MUST de la sección 20 de RFC 0009 y aprobar la suite pública de la versión indicada.

La declaración deberá incluir:

1. nombre e identificador público del implementador;
2. nombre y versión de su implementación;
3. `aip_version` validada, inicialmente `aip/0.1`;
4. versión y origen verificable de la suite ejecutada;
5. fecha de ejecución y resumen de resultados;
6. perfil de transporte, almacenamiento o seguridad que use, marcado expresamente como opcional y no parte de Core;
7. limitaciones conocidas y perfiles opcionales no soportados; ningún requisito MUST de AIP Core puede declararse no aplicable.

La primera fase será **autodeclarada y reproducible**: no existe aún una autoridad central de certificación. La suite, sus hashes/versiones y el informe deben permitir que otra parte repita la verificación. Una marca, directorio o programa formal de certificación requerirá una decisión de gobernanza separada.

## 15. Plan de implementación posterior

La implementación se deberá realizar solo después de aprobar este sprint y en tareas separadas:

1. **Fase A — Matriz de requisitos:** mapear cada MUST de RFC 0009 a esquema, vector o ambas cosas.
2. **Fase B — Esquemas Core:** crear el sobre, tipos comunes y ocho esquemas de payload; validar reglas de `task_id`.
3. **Fase C — Vectores:** publicar casos válidos, inválidos, de secuencia e idempotencia con resultados esperados.
4. **Fase D — Runner neutral:** implementar un ejecutor y un contrato de adaptador que no dependa de la aplicación de referencia.
5. **Fase E — Integración de referencia:** adaptar Sprint 001 solo como una implementación candidata, sin convertir sus contratos internos en el protocolo.
6. **Fase F — Segunda implementación:** probar una implementación independiente y documentar discrepancias.
7. **Fase G — Publicación de conformance:** versionar la suite, publicar instrucciones de ejecución y un formato de declaración autodeclarada.

Cada fase deberá tener su propio alcance, pruebas, revisión arquitectónica y PR. No se combinarán esquemas, runner, SDK ni extensiones en un único cambio.

## 16. Casos de prueba que deberá cubrir la implementación futura

La suite de Core deberá incluir, como mínimo:

| ID | Escenario | Resultado esperado |
| --- | --- | --- |
| C-01 | Sobre `capability.query` válido. | Aceptación estructural. |
| C-02 | `capability.result` vacío válido. | Aceptación estructural. |
| C-03 | Candidato válido y compatible. | Aceptación estructural. |
| C-04 | `task.request` → `task.accepted` → `task.result`. | Secuencia válida, correlación y tarea preservadas. |
| C-05 | `task.request` → `task.error`. | Error seguro con `task_id` obligatorio. |
| C-06 | Versión incompatible. | `protocol.error` sin `task_id`. |
| C-07 | Payload inválido de `capability.query`. | `protocol.error` sin `task_id`. |
| C-08 | Duplicado equivalente de `message_id`. | No hay ejecución ni evidencia duplicada. |
| C-09 | Duplicado conflictivo de `message_id`. | `protocol.error` con `message_id_conflict`. |
| C-10 | Resultado después de cancelación. | Rechazo por transición inválida. |
| C-11 | Preservación de `correlation_id` y `task_id`. | Valores conservados donde RFC 0009 exige. |
| C-12 | Sobre inválido que aún permite respuesta AIP. | `protocol.error` seguro y sin `task_id`. |
| C-13 | `protocol.error` con `task_id`. | Rechazo de esquema. |
| C-14 | `task.error` sin `task_id`. | Rechazo de esquema. |
| C-15 | Orden de arreglos distinto en duplicado. | Conflicto, no equivalencia. |
| C-16 | Whitespace u orden de propiedades distinto en duplicado. | Equivalencia, si los demás campos coinciden. |

No se requerirá un vector Core que enlace evidencia posterior a `task.result`: RFC 0009 reserva ese vínculo para una extensión Evidence futura.

## 17. Criterios de aceptación

Sprint 002 estará listo para revisión si `planning/SPRINT-002.md`:

- delimita explícitamente que el resultado es diseño y no implementación;
- cubre el sobre y los ocho mensajes Core de RFC 0009;
- separa validación de esquema, reglas semánticas y pruebas de secuencia;
- define una organización de directorios y los archivos futuros sin crearlos;
- describe vectores válidos, inválidos, de secuencia e idempotencia;
- preserva la regla de `task.error` con `task_id` y `protocol.error` sin `task_id`;
- establece reglas claras de versionado y compatibilidad hacia atrás;
- define una conformance reproducible y autodeclarada para terceros;
- no convierte transporte, criptografía, evidencia posterior ni extensiones en requisitos Core;
- no modifica código, RFCs ni documentos distintos de este sprint;
- pasa `git diff --check` y el diff contiene únicamente este documento.

## 18. Riesgos

| Riesgo | Mitigación dentro del plan |
| --- | --- |
| Esquemas contradicen RFC 0009. | Matriz de trazabilidad de MUST antes de escribirlos; RFC sigue siendo la fuente normativa. |
| JSON Schema se usa para reglas de estado o idempotencia que no puede expresar. | Separar validación estructural de vectores de secuencia e idempotencia. |
| El runner favorece el lenguaje de NeuroNet. | Contrato de adaptador neutral y vectores consumibles sin el código de referencia. |
| Una certificación temprana centraliza el estándar. | Conformance inicial autodeclarada, reproducible y sin sello exclusivo. |
| Cambios menores rompen implementadores existentes. | Versionar AIP, esquemas, vectores y runner por separado; preservar regresiones. |
| Alcance se expande a seguridad, transporte o Evidence. | Mantener las extensiones fuera del árbol Core y registrarlas como trabajo futuro. |
| Fixtures exponen datos sensibles. | Usar solo datos sintéticos y prohibir secretos, credenciales y trazas. |

## 19. Definition of Done

El Sprint 002 se considerará terminado cuando:

- exista este documento como único cambio funcional;
- la arquitectura de esquemas, vectores y suite sea revisable sin código;
- se hayan declarado directorios, archivos futuros, requisitos de conformance y límites de cada capa;
- los casos de prueba cubran los requisitos Core obligatorios de RFC 0009;
- las reglas de compatibilidad no alteren el protocolo existente;
- `git diff --check` pase;
- el cambio se encuentre en una rama separada, tenga un commit claro y un PR draft;
- ChatGPT complete la revisión arquitectónica y Ricardo apruebe el merge.

## 20. Trabajo futuro no incluido

- Publicación de JSON Schema y fixtures.
- Implementación del runner de conformance y sus adaptadores.
- Integración de la implementación de referencia Sprint 001 con el runner.
- Segunda implementación independiente e informe de interoperabilidad.
- Extensión Evidence para vincular resultados inmutables con evidencia posterior.
- Perfiles de transporte, seguridad, identidad, autorización, límites de tamaño y artefactos.
- Registro de extensiones, programa de certificación, marca de compatibilidad y gobernanza de releases.

## 21. Preguntas y decisiones pendientes

1. **Draft de JSON Schema:** la implementación posterior deberá proponer una versión concreta con soporte de herramientas antes de crear esquemas. Recomendación: elegir una versión moderna, estable y ampliamente soportada, y fijarla en el manifiesto de suite.
2. **Formato de reporte:** se debe decidir si el informe inicial será JSON, texto legible o ambos. Recomendación: JSON como formato canónico y una vista humana derivada.
3. **Contrato del runner:** se debe acordar cómo un adaptador expone mensajes y estado al ejecutor sin imponer HTTP. Recomendación: interfaz local mínima y perfiles de transporte separados.
4. **Gobernanza de vectores:** debe definirse quién aprueba adiciones o correcciones de vectores. Recomendación: seguir el proceso RFC y no permitir cambios silenciosos en una suite ya versionada.
5. **Certificación futura:** una autoridad, sello o directorio de implementaciones requiere un documento de gobernanza independiente. Recomendación: mantener inicialmente autodeclaración reproducible.
6. **Campos de extensión:** RFC 0009 permite campos opcionales definidos por extensiones compatibles y que los receptores ignoren campos opcionales desconocidos sin alterar semántica Core, pero no define todavía su namespace ni la política estructural de aceptación. Antes de publicar JSON Schema se debe resolver mediante RFC o decisión arquitectónica si esos campos usarán un namespace explícito, una envoltura de extensiones u otra convención compatible.
