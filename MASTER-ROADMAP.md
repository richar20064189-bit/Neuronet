# MASTER ROADMAP — NeuroNet

**Estado:** Auditoría arquitectónica inicial  
**Fecha:** 2026-08-02  
**Horizonte:** 24 meses, 5 años y 10 años  
**Decisión rectora:** NeuroNet debe diseñarse como infraestructura y estándar federado; no como una aplicación central que coordina agentes de terceros.

## 1. Veredicto ejecutivo

La tesis de NeuroNet es valiosa: la siguiente capa de Internet no será solo de modelos, sino de coordinación entre identidades, capacidades, permisos, resultados y responsabilidad. La documentación actual reconoce correctamente los problemas de fragmentación, control del usuario, permisos limitados, trazabilidad e interoperabilidad.

Sin embargo, NeuroNet todavía no es una infraestructura. Hoy es una combinación de:

1. Una visión sólida de producto y ecosistema.
2. Borradores iniciales de un protocolo llamado AIP.
3. Una arquitectura lógica centralizada.
4. Un prototipo local que simula mensajes, permisos y agentes internos.

El riesgo principal no es técnico: es conceptual. Los documentos mezclan cuatro cosas que deben poder existir separadamente:

- el **estándar de comunicación**;
- la **infraestructura de confianza y autorización**;
- los **servicios opcionales** de descubrimiento, pago y observabilidad;
- los **productos NeuroNet**, como el agente personal, el Marketplace y la interfaz web.

Si estos límites no se corrigen ahora, AIP se convertirá en la API privada de una plataforma. Si se corrigen, NeuroNet puede aspirar a ser una capa común que terceros implementen sin pedir permiso a NeuroNet.

### Nivel de madurez actual

| Área | Madurez | Lectura honesta |
| --- | ---: | --- |
| Visión y principios | 2/5 | Clara, diferenciada y razonable. |
| Arquitectura conceptual | 1.5/5 | Identifica componentes, pero aún no define fronteras federadas. |
| Especificación AIP | 1/5 | Hay buenas intenciones y RFCs; faltan contratos normativos y perfiles verificables. |
| Seguridad y autorización | 0.5/5 | Principios correctos, sin modelo de amenaza ni formato interoperable cerrado. |
| Implementación | 0.5/5 | Demo local, no referencia de protocolo ni sistema seguro. |
| Gobernanza | 0.5/5 | Proceso RFC inicial, sin régimen de adopción, IPR ni independencia. |
| Ecosistema | 0/5 | No hay implementadores externos, conformance ni interoperabilidad demostrada. |

**Conclusión:** NeuroNet está en etapa **pre-estándar**. Debe dejar de añadir funcionalidades de aplicación y concentrarse en definir una primera unidad de interoperabilidad que dos implementaciones independientes puedan ejecutar.

## 2. Arquitectura recomendada: separar planos y evitar centralización

La arquitectura objetivo no debe tener un “orquestador global” ni un “Marketplace obligatorio”. Debe permitir que una persona, empresa, gobierno o desarrollador opere su propio coordinador, directorio, política de confianza y agente.

```mermaid
flowchart TB
    subgraph Product["Plano de producto — opcional"]
      UX["Agente personal / UX NeuroNet"]
      MKT["Directorio o Marketplace NeuroNet"]
      PAY["Servicio de pagos NeuroNet"]
    end

    subgraph Trust["Plano de confianza — federable"]
      ID["Identidad de principal"]
      AUTH["Autorización delegada"]
      POL["Política y confianza"]
      REV["Estado / revocación"]
    end

    subgraph Core["AIP Core — estándar abierto"]
      ENV["Envelope, versión y correlación"]
      TASK["Interacción de tarea"]
      CAP["Capacidades y manifiestos"]
      ART["Referencias de artefactos y evidencia"]
    end

    subgraph Transport["Plano de transporte — intercambiable"]
      HTTP["HTTPS"]
      QUEUE["Cola / asincronía"]
      LOCAL["Local / embebido"]
    end

    UX --> AUTH
    MKT --> CAP
    PAY --> AUTH
    ID --> AUTH
    AUTH --> ENV
    POL --> ENV
    ENV --> TASK
    TASK --> ART
    ENV --> HTTP
    ENV --> QUEUE
    ENV --> LOCAL
```

### Principios no negociables

1. **AIP no depende de NeuroNet.** Un agente compatible debe poder usar AIP sin cuenta, Marketplace, pago o coordinador central de NeuroNet.
2. **El coordinador es un rol, no una autoridad del protocolo.** Puede ser un agente personal, un servicio empresarial o un flujo humano.
3. **Descubrimiento y confianza son separables.** Un directorio puede ayudar a encontrar agentes, pero no debe ser requisito para que dos agentes conocidos se comuniquen.
4. **Los pagos son una extensión.** No pertenecen al núcleo de mensajería ni autorización.
5. **La identidad no se inventa dentro de un prefijo propietario.** AIP debe aceptar identidades y mecanismos de resolución interoperables.
6. **El protocolo debe especificar resultados observables, no razonamiento interno del modelo.**

## 3. Auditoría por sección

| # | Área | Estado actual | Problema y riesgo futuro | Cambio recomendado y por qué | Impacto | Prioridad |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | Arquitectura | Componentes bien identificados, con agente personal y orquestador como centro. | Confunde una arquitectura de producto con una arquitectura de Internet; presupone coordinación central. | Adoptar los cuatro planos anteriores y declarar qué es estándar, servicio opcional y producto. | Evita lock-in y permite múltiples implementaciones. | P0 |
| 2 | Escalabilidad | Se habla de microservicios y separación futura. | Escalar servicios centrales no crea una red; el cuello de botella será confianza, entrega y política entre dominios. | Diseñar federación, partición por tenant/dominio, límites de cuota y transporte asíncrono antes de separar microservicios. | Soporta muchas organizaciones sin depender de un centro. | P1 |
| 3 | Seguridad | Principios de mínimo privilegio, expiración y revocación. | No hay modelo de amenaza, canonización de firma, defensa contra replay, confused deputy, prompt injection, egress o supply chain. | Crear un threat model normativo y perfiles de seguridad antes de abrir agentes externos. | Reduce riesgos catastróficos y define implementación verificable. | P0 |
| 4 | Modularidad | Los documentos separan identidad, permisos, orquestación, registro y eventos. | Las RFC actuales hacen que AIP absorba Marketplace, pagos y producto. | Dividir AIP en módulos independientes: Core, AuthZ, Task, Capability, Discovery, Evidence y Economics. | Permite adopción incremental. | P0 |
| 5 | Acoplamiento | El prototipo elige agentes internos y genera mensajes desde un único servidor. | El protocolo queda acoplado al orquestador, al catálogo, al almacenamiento y al modelo de estado de NeuroNet. | Definir interfaces de rol; ninguna implementación debe conocer el almacenamiento o Marketplace del otro extremo. | Hace posible interoperabilidad real. | P0 |
| 6 | Gobernanza | Existe proceso RFC centralizado y borrador de roles. | Falta carta del protocolo, reglas de adopción, propiedad intelectual, autoridad de versión y salida de control fundador. | Crear charter de AIP y proceso de decisión público; plan de transición a fundación o entidad neutral después de adopción externa. | Da legitimidad y reduce temor a lock-in. | P0 |
| 7 | APIs | Se proponen rutas REST `/v1` para usuarios, agentes y Marketplace. | REST de producto no es AIP; no hay contratos formales, idempotencia por operación, auth ni compatibilidad real. | Separar API de producto de wire protocol AIP; publicar esquemas, test vectors y contrato formal por cada uno. | Evita que la API privada se confunda con el estándar. | P0 |
| 8 | SDK | Buen concepto de manifiesto, validación y pruebas. | No existe modelo de compatibilidad, empaquetado, sandbox ni suite de conformidad. | Construir primero un kit de conformidad independiente del SDK; después SDKs de referencia. | Facilita adopción sin forzar un lenguaje. | P1 |
| 9 | Marketplace | Está planteado como catálogo, verificación y reputación. | Un Marketplace central como requisito mata la neutralidad y crea conflicto entre estándar y distribuidor. | Renombrar conceptualmente a “directorio y trust service opcional”; NeuroNet puede operar uno, no controlar el único. | Permite competencia y directorios federados. | P0 |
| 10 | Modelo económico | Comisión, planes y verificación aparecen como ingresos futuros. | Cobrar por el núcleo protocolar disuade adopción; pagos tempranos amplían riesgo regulatorio. | Mantener AIP libre de tasa; monetizar hosting, confianza, herramientas empresariales y operación administrada. | Alinea negocio con adopción de infraestructura. | P1 |
| 11 | Identidad | IDs legibles, perfiles y tokens firmados propuestos. | Los prefijos `person:` y `agent:` no definen resolución global, control de claves, rotación, recuperación ni soberanía. | Definir “principal AIP” como URI verificable y perfiles de identidad intercambiables; separar identificación de reputación. | Base de confianza entre organizaciones. | P0 |
| 12 | Memoria | Se mencionan memoria de tarea, usuario y sistema. | No hay propiedad, aislamiento, portabilidad, retención, consentimiento, ni límite entre contexto y memoria. | Crear un protocolo de contexto y memoria: datos de tarea efímeros, memoria de usuario portable y registros de agente locales. | Evita vigilancia, lock-in y filtraciones. | P0 |
| 13 | Comunicación | HTTPS, reintentos e idempotencia se proponen. | Falta contrato de entrega, acuse, orden causal, backpressure, async callbacks y manejo de artefactos grandes. | Definir un perfil HTTPS mínimo y una abstracción de transporte; separar mensaje de entrega. | Evita que la red falle de forma no determinista. | P0 |
| 14 | Protocolo | Hay envelope, estados y mensajes iniciales. | Son ejemplos, no especificaciones normativas; faltan esquemas, campos obligatorios, semántica de errores y compatibilidad. | Publicar AIP Core 0.1 con lenguaje MUST/SHOULD, JSON Schema o equivalente, ejemplos y vectores de prueba. | Convierte documentos en estándar implementable. | P0 |
| 15 | Base de datos | Modelo relacional conceptual y eventos. | La demo usa un JSON sin control de concurrencia; el documento mezcla estado operacional y auditoría. | Separar estado transaccional, audit log append-only, artefactos y datos personales; no exigir una base de datos concreta al protocolo. | Confiabilidad y portabilidad. | P1 |
| 16 | Observabilidad | Eventos legibles y auditables. | Un historial de UX no equivale a auditoría; faltan trazas, métricas, SLOs, integridad, retención y exportación. | Definir modelo de eventos con trazas, auditoría tamper-evident y telemetría opt-in. | Operación segura a escala. | P1 |
| 17 | Experiencia de desarrolladores | SDK conceptual y manifest. | No hay quickstart neutral, sandbox, fixtures, simulador, validadores ni certificación. | Crear conformance CLI, ejemplos mínimos, servidor de prueba y matriz de compatibilidad antes de varios SDKs. | Reduce fricción de adopción. | P1 |
| 18 | Ecosistema | Se propone publicar agentes y ampliar proveedores. | Falta estrategia para resolver el problema de arranque: por qué un tercero implementaría AIP hoy. | Elegir un vertical y lograr dos implementaciones independientes; ofrecer valor inmediato sin requerir red masiva. | Crea prueba de interoperabilidad y demanda real. | P0 |
| 19 | Riesgos | Se listan seguridad, privacidad y complejidad. | Faltan riesgos de captura de estándar, concentración, abuso de agentes, responsabilidad, regulación y economía adversarial. | Mantener registro de riesgos con propietarios, disparadores y mitigaciones por fase. | Reduce sorpresas estratégicas. | P0 |
| 20 | Ventaja competitiva | Visión de coordinación, permisos y trazabilidad. | “Marketplace de agentes” y “agente personal” son replicables; no son foso estructural. | Competir en especificación rigurosa, conformance, trust tooling, referencias y gobernanza creíble. | Construye una ventaja acumulativa y ecosistema. | P0 |

## 4. Errores críticos, importantes y menores

### Críticos — deben resolverse antes de llamar a AIP un estándar

1. **AIP, Marketplace y aplicación están fusionados conceptualmente.**  
   **Corrección:** separar el estándar abierto de los servicios y productos NeuroNet. Un agente debe poder interoperar por dirección conocida sin Marketplace.

2. **La autorización es una idea, no un protocolo verificable.**  
   Los RFCs describen tokens firmados pero no definen formato canónico, algoritmos permitidos, validación, claves, revocación, delegación encadenada o audiencias.  
   **Corrección:** AIP AuthZ debe ser un módulo de seguridad propio con perfiles de implementación y vectores negativos de prueba.

3. **La identidad no tiene resolución ni soberanía definidas.**  
   Un string como `agent:search:travel_v1` no es una identidad global ni prueba quién controla la clave.  
   **Corrección:** definir identificadores URI, documento de identidad/servicio, rotación, prueba de posesión y compatibilidad con múltiples proveedores de identidad.

4. **La demo contradice los documentos de seguridad.**  
   El servidor acepta todas las solicitudes sin autenticación, guarda datos en un archivo JSON, fabrica mensajes y marca permisos activos sin validarlos. Además, una revocación puede convertir una tarea terminada en `cancelled`, contradiciendo el estado terminal definido en RFC 0002.  
   **Corrección:** etiquetar el código como demo de UX, no referencia AIP; no construir más funciones sobre él hasta definir los contratos de seguridad.

5. **No existe una prueba de interoperabilidad independiente.**  
   Un protocolo no existe hasta que dos implementaciones no coordinadas interpretan la misma especificación y pasan las mismas pruebas.  
   **Corrección:** prioridad absoluta a test vectors y dos reference implementations mínimas.

### Importantes — resuélvanse antes de abrir el sistema a terceros

- El modelo de memoria y contexto está ausente.
- No existe un modelo de política de confianza: quién acepta a quién, bajo qué reglas y con qué evidencia.
- La entrega de mensajes no define acuses, reintentos, límites ni asynchrony suficiente.
- Los resultados y eventos no tienen un formato canónico ni modelo de integridad.
- El Marketplace adelanta reputación y monetización antes de tener conformance.
- No hay estrategia de namespaces, registro de esquemas ni deprecación operativa.
- No existe una matriz de responsabilidad para incidentes y abuso entre usuario, agente, proveedor, coordinador y conector.

### Menores — deben corregirse antes de una beta pública

- Numeración y nomenclatura documental mezclan fases de producto con artefactos de estándar.
- Los manifiestos tienen ejemplos, pero no un esquema versionado ni compatibilidad de tipos de entrada/salida suficientemente precisa.
- El lenguaje de algunos RFCs es aspiracional; debe migrar a requisitos normativos.
- Faltan glosario, taxonomía de roles y registro de términos reservados.

## 5. Migración de la arquitectura actual

No se debe desechar el trabajo hecho. Debe reclasificarse.

| Activo actual | Nuevo lugar | Acción |
| --- | --- | --- |
| Foundation, Visión y Filosofía | Constitución de producto y comunidad | Mantener; ajustar para declarar independencia del protocolo. |
| AIP v0.1 y RFC 0001–0008 | Borradores de diseño | Congelar como `draft`, no como estándar ejecutable. |
| Agente personal, UI y backend local | Referencia UX / demo | Mantener como sandbox; eliminar cualquier pretensión de seguridad o interoperabilidad. |
| Marketplace | Producto opcional de directorio y trust | Separar de AIP Core; no hacerlo obligatorio. |
| Pagos | Extensión AIP Economics | Mantener fuera del MVP del protocolo. |
| Eventos y auditoría | AIP Evidence + observabilidad de producto | Separar historial humano, telemetría y audit log. |

### Primera migración arquitectónica

1. Crear un repositorio o árbol independiente llamado `aip-spec` con solo especificaciones, esquemas, test vectors y decisiones de versión.
2. Convertir NeuroNet Web en `reference-demo`, sin que defina la semántica del estándar.
3. Crear una carta de alcance: **AIP Core no incluye modelo, marketplace, pago, memoria permanente ni interfaz de usuario.**
4. Exigir que cualquier decisión del protocolo responda: “¿puede implementarla un tercero sin servicio NeuroNet?”

## 6. Arquitectura recomendada por capas

### AIP Core 0.1 — lo mínimo que debe estandarizarse primero

- Envelope canónico de mensajes.
- Identificadores de mensaje, correlación y conversación.
- Semántica de entrega y acuse.
- Negociación de versión.
- Códigos de error normalizados.
- Referencias de artefactos, no transporte de datos grandes.

### AIP AuthZ 0.1 — extensión obligatoria para acciones protegidas

- Principal, emisor, audiencia y prueba de posesión.
- Grant delegado con propósito, recurso, acción, límite temporal y cadena de delegación.
- Reglas de reducción de privilegio.
- Estado de revocación y expiración.
- Perfil criptográfico y canonicalización definidos, no inventados por cada proveedor.

### AIP Task 0.1 — extensión de coordinación

- Solicitud, aceptación, progreso, bloqueo, cancelación y resultado.
- Máquina de estados para tarea y subtarea.
- Contrato de idempotencia y reintentos.
- Declaración de riesgo y requisitos de aprobación.

### AIP Capability y Discovery 0.1 — extensiones opcionales

- Manifiesto firmable de agente.
- Capacidades con entradas, salidas, límites, jurisdicción y permisos requeridos.
- Descubrimiento directo por URL y directorios opcionales.
- Políticas de selección; no ranking central obligatorio.

### AIP Evidence y Context 0.1 — extensiones posteriores

- Resultado estructurado, procedencia, evidencia y revisión.
- Contexto de tarea referenciado y con permiso.
- Memoria de usuario portable y no transferida por defecto.

## 7. Roadmap de 24 meses

### Meses 0–3: corregir el alcance

- Publicar AIP Charter, glosario, límites y principios de neutralidad.
- Separar `AIP Core`, servicios opcionales y productos NeuroNet en documentación y repositorios.
- Escribir threat model v0.1 y matriz de roles/responsabilidades.
- Convertir RFC 0001–0008 en backlog de especificación, no en decisiones cerradas.
- Elegir **un solo caso de interoperabilidad**: por ejemplo, un coordinador de proyecto de software que delega una investigación de bajo riesgo a un agente externo conocido.

**Puerta de salida:** el equipo puede explicar en una página qué hace AIP y qué no hace sin mencionar Marketplace, IA concreta o pagos.

### Meses 4–6: especificación y conformance

- Publicar AIP Core 0.1, AIP Task 0.1 y AIP AuthZ 0.1 como borradores normativos.
- Crear esquemas canónicos, test vectors, ejemplos positivos/negativos y matriz de compatibilidad.
- Definir perfil HTTPS inicial, acuses, reintentos e idempotencia.
- Diseñar un conformance CLI que no dependa de la app NeuroNet.

**Puerta de salida:** dos implementaciones internas separadas pasan la misma suite sin compartir librería de protocolo.

### Meses 7–12: interoperabilidad real y seguridad

- Conseguir una implementación externa o una segunda implementación hecha por un equipo independiente.
- Ejecutar pruebas cruzadas de identidad, delegación, cancelación, duplicados, expiración y errores.
- Revisar seguridad por especialistas externos antes de exponer conectores o datos reales.
- Construir un sandbox de federación y un directorio de prueba opcional.

**Puerta de salida:** una tarea de bajo riesgo se completa entre dos dominios operados por equipos distintos, con evidencia y permisos verificables.

### Meses 13–18: herramientas y adopción temprana

- Publicar SDK de referencia en un lenguaje, generadores de esquema y herramientas de diagnóstico.
- Abrir perfiles de capacidad para el vertical inicial.
- Crear programa de compatibilidad y marca de conformidad.
- Operar un servicio NeuroNet opcional de directorio, observabilidad y sandbox; no obligarlo para AIP.

**Puerta de salida:** al menos tres implementadores y un caso de uso repetible con valor económico claro.

### Meses 19–24: AIP 1.0 candidato

- Congelar cambios incompatibles y publicar política de deprecación.
- Llevar AIP Core/Task/AuthZ a candidato 1.0 solo si existen implementaciones independientes y evidencia de seguridad.
- Formalizar gobernanza multi-participante y plan de independencia institucional.
- Decidir si Marketplace, pagos y trust services se lanzan como productos de NeuroNet, nunca como requisitos del estándar.

**Puerta de salida:** AIP puede sobrevivir técnica y jurídicamente aunque NeuroNet deje de operar un servicio central.

## 8. Roadmap de 5 años

1. AIP Core, Task y AuthZ estables, con perfiles por industria en lugar de un protocolo gigantesco.
2. Múltiples implementaciones, SDKs comunitarios y directorios interoperables.
3. Una entidad de gobernanza independiente con participación de proveedores, desarrolladores y usuarios institucionales.
4. Conformance reconocida como requisito para agentes de alto impacto dentro de organizaciones.
5. Negocio NeuroNet sostenido por servicios administrados, seguridad, herramientas empresariales y trust services, no por control exclusivo del protocolo.
6. Integración con al menos dos familias de identidad, transporte y almacenamiento de artefactos.

## 9. Roadmap de 10 años

El objetivo razonable no es “controlar Internet de los agentes”. Es que AIP sea una opción estable y confiable cuando organizaciones distintas necesitan delegar una acción entre sistemas autónomos con identidad, autoridad, evidencia y responsabilidad.

Para llegar allí, NeuroNet debe aspirar a:

- Un núcleo pequeño, conservador y estable.
- Extensiones negociables por dominio.
- Implementaciones que no dependan de NeuroNet.
- Gobernanza legítima y transparente.
- Compatibilidad hacia atrás y migraciones previsibles.
- Una comunidad que mantenga el estándar incluso si cambia la empresa original.

## 10. Backlog priorizado

### P0 — no construir más producto hasta cerrar estas decisiones

1. **RFC 0009: AIP Charter, alcance y arquitectura de planos.**
2. **RFC 0010: Principal identifiers, resolución y rotación de claves.**
3. **RFC 0011: AIP AuthZ — grants, delegación, audiencia, revocación y canonicalización.**
4. **RFC 0012: AIP Core envelope, esquema y error model.**
5. **RFC 0013: Máquina de estados de tarea/subtarea y semántica de cancelación.**
6. **Threat Model v0.1** con trust boundaries y ataques contra agentes/modelos/conectores. 
7. **AIP Conformance Suite v0.1** con test vectors y pruebas negativas.
8. **Separación documental y de repositorio** entre especificación, demo y productos opcionales.

### P1 — antes de beta con terceros

1. RFC de transporte HTTPS, acuses, reintentos, callbacks y backpressure.
2. RFC de manifiesto de capacidades, entradas/salidas y niveles de riesgo.
3. RFC de evidencia, artefactos y procedencia canónica.
4. RFC de contexto, memoria y portabilidad de datos.
5. Política de trust, verificación y responsabilidad de proveedor.
6. Sandbox de federación, observabilidad y reporte de incidentes.
7. Dos implementaciones independientes y revisión de seguridad externa.

### P2 — después de interoperabilidad demostrada

1. Directorio federado y perfiles de descubrimiento.
2. SDKs adicionales, generadores, depurador de flujos y conformance cloud.
3. AIP Economics como extensión opcional.
4. Reputación portable y mecanismos de apelación.
5. Perfiles para sectores regulados solo con expertos de dominio.

## 11. Documentación faltante

- AIP Charter y constitución de compatibilidad.
- Glosario y taxonomía de roles: principal, agente, coordinador, proveedor, directorio, conector, auditor.
- Arquitectura de referencia de planos y trust boundaries.
- Modelo de amenaza y guía de seguridad para implementadores.
- Especificación de memoria/contexto y portabilidad de usuario.
- Política de retención, borrado, exportación y evidencia.
- Guía de privacidad para implementadores, distinta de la política de producto NeuroNet.
- Matriz de responsabilidad e incident response entre participantes federados.
- Política de namespace, esquemas, registro y deprecación.
- Documento de estrategia de adopción con un vertical concreto y criterios de éxito.

## 12. RFCs faltantes

| RFC propuesto | Propósito | Prioridad |
| --- | --- | --- |
| 0009 — Charter y límites AIP | Separar estándar, extensiones y productos. | P0 |
| 0010 — Principals e identidad | Resolver identifiers, claves y rotación. | P0 |
| 0011 — Authorization grants | Delegación verificable y revocación. | P0 |
| 0012 — Core envelope y schemas | Campos, canonicalización y errores. | P0 |
| 0013 — Task lifecycle | Estados de tarea/subtarea y compensación. | P0 |
| 0014 — Transporte y delivery profiles | HTTPS, async, acuses, duplicados y timeouts. | P1 |
| 0015 — Capability manifest | Capacidades, tipos, límites y riesgo. | P1 |
| 0016 — Context, memory y artifacts | Referencias, propiedad, acceso y retención. | P1 |
| 0017 — Evidence y provenance | Resultados, fuentes y revisión. | P1 |
| 0018 — Trust policy y attestations | Verificación, confianza y evidencia de proveedor. | P1 |
| 0019 — Conformance | Suites, perfiles y marca de compatibilidad. | P1 |
| 0020 — Economics extension | Cotización, autorización y pagos opcionales. | P2 |

## 13. Protocolos, servicios, SDKs y estándares faltantes

### Protocolos

- AIP Core.
- AIP AuthZ.
- AIP Task.
- AIP Transport Profile.
- AIP Capability Manifest.
- AIP Context/Artifacts.
- AIP Evidence.
- AIP Trust. 
- AIP Economics, únicamente como extensión posterior.

### Servicios de referencia — opcionales, nunca obligatorios

- Resolver de perfiles/identidad.
- Servicio de estado de revocación.
- Directorio de capacidades.
- Registry de esquemas y versiones.
- Conformance service y sandbox.
- Servicio de evidencia/artefactos con acceso delegado.
- Observabilidad y gestión de incidentes.

### SDKs y herramientas

- Conformance CLI antes que SDK completo.
- SDK de referencia para un lenguaje de adopción rápida.
- Bibliotecas de validación separadas para Core, AuthZ y Task.
- Generador de manifest y validador de esquemas.
- Simulador de agentes, permisos, fallos y reintentos.
- Inspector de trazas AIP y redactor de datos sensibles.

### Estándares de trabajo que NeuroNet debe adoptar, no reinventar

- Esquemas formales y versionados para mensajes.
- Canonicalización y firmas basadas en primitivas criptográficas ampliamente revisadas.
- Semántica clara de URI/identificadores y resolución.
- Pruebas de conformidad, golden vectors y compatibilidad hacia atrás.
- Licencia de especificación y política de patentes/propiedad intelectual que permita implementaciones de terceros.

## 14. Principios de diseño para los próximos 20 años

1. El núcleo debe ser menor que el ecosistema que habilita.
2. Cualquier tercero debe poder implementar AIP sin contrato comercial con NeuroNet.
3. Cada extensión debe poder fallar o no existir sin impedir la comunicación básica.
4. La autoridad debe ser explícita, verificable, mínima y revocable.
5. La memoria del usuario debe ser portable; el comportamiento interno de un agente no es un estándar.
6. La compatibilidad es una función de producto y gobernanza, no un detalle de versión.
7. No se inventa criptografía ni se declara seguridad sin pruebas y perfiles ejecutables.
8. La neutralidad se demuestra con implementaciones independientes, no con una declaración de intención.
9. El Marketplace, la reputación y los pagos deben competir como servicios, no capturar el protocolo.
10. La métrica principal no es número de agentes registrados: es número de interacciones verificables entre dominios independientes.

## 15. Decisión inmediata

**Pausar la expansión funcional del prototipo.** El siguiente artefacto no debe ser otro agente, conector ni pantalla. Debe ser **RFC 0009 — AIP Charter, Scope and Planes**, seguido de un modelo de amenaza y AIP AuthZ.

Cuando esos tres artefactos estén aprobados, el prototipo puede reconstruirse como una referencia que demuestre una especificación, no como la fuente de verdad del protocolo.
