# RFC 0003 — Descubrimiento de agentes y negociación de capacidades

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC define cómo un agente encuentra otros agentes capaces de realizar una tarea y cómo verifica que sus capacidades, riesgos, permisos y condiciones son compatibles antes de delegar trabajo.

## Problema

Un agente personal no debe enviar tareas a cualquier agente disponible. Necesita saber qué hace, quién lo opera, qué versión de AIP soporta, qué permisos requerirá, cuáles son sus límites y si es apropiado para el riesgo de la tarea.

## Propuesta

### Registro de agentes

El Marketplace mantiene un registro consultable de perfiles de agentes. Cada perfil debe contener:

```json
{
  "agent_id": "agent:search:travel_v1",
  "name": "Travel Search Agent",
  "provider": "org:example_labs",
  "aip_versions": ["aip/0.1"],
  "capabilities": ["search", "compare", "summarize"],
  "input_types": ["text/plain", "application/json"],
  "output_types": ["application/json", "text/markdown"],
  "required_permissions": ["internet.search"],
  "risk_level": "low",
  "availability": "available",
  "pricing_model": "free"
}
```

El perfil público no debe incluir credenciales, instrucciones internas ni datos de tareas anteriores.

### Consulta de descubrimiento

El agente personal u orquestador envía una consulta con la capacidad buscada y restricciones mínimas:

```json
{
  "capabilities": ["search", "compare"],
  "aip_version": "aip/0.1",
  "max_risk_level": "low",
  "required_output": "text/markdown",
  "constraints": {
    "language": "es",
    "pricing": "free"
  }
}
```

El registro devuelve agentes compatibles ordenados por criterios transparentes: compatibilidad, verificación, disponibilidad, calidad histórica y costo cuando corresponda.

## Reglas de selección

Un agente solo puede ser considerado si:

1. Soporta una versión AIP compatible.
2. Declara la capacidad solicitada.
3. Su nivel de riesgo no supera el autorizado para la tarea.
4. Sus permisos requeridos pueden ser concedidos dentro del alcance actual.
5. Tiene un proveedor identificado y no está suspendido.
6. Puede producir un formato de salida aceptable.

La selección debe guardar una explicación simple: por qué se eligió el agente y qué alternativas se descartaron cuando la decisión tenga impacto relevante.

## Negociación de capacidades

Antes de comenzar una subtarea, el emisor puede enviar `capability.negotiate` con el objetivo, entradas disponibles, resultado esperado, límites y permisos potenciales.

El receptor responde con una de estas opciones:

| Respuesta | Significado |
| --- | --- |
| `capability.accepted` | Puede realizar la tarea bajo las condiciones propuestas. |
| `capability.adjusted` | Puede realizarla, pero propone límites, costo o formato distinto. |
| `capability.declined` | No puede realizarla de forma confiable. |

Solo después de una respuesta aceptada o de que el usuario apruebe un ajuste, se envía `task.request`.

## Riesgo y aprobación humana

Para tareas de riesgo bajo, el agente personal puede seleccionar automáticamente un agente compatible dentro de las preferencias del usuario.

Para riesgo medio o cuando existen costos, acceso a datos privados o alternativas significativamente distintas, debe mostrar la selección y pedir aprobación del usuario. Las tareas de riesgo alto están fuera del MVP.

## Disponibilidad y salud

Los agentes pueden publicar estados: `available`, `degraded`, `maintenance` o `unavailable`. Un estado de disponibilidad no garantiza calidad ni autorización; solo indica si el agente acepta nuevas tareas.

Un agente que acumule errores, incumplimientos de permisos o alertas de seguridad puede ser suspendido por el Marketplace.

## Privacidad

El descubrimiento se realiza con descriptores de capacidad y restricciones generales. El objetivo completo y los datos privados de una tarea no se entregan hasta que exista una selección compatible y el permiso aplicable.

## MVP

El MVP usará un catálogo interno con tres agentes. La negociación puede ser determinista y no incluir precio ni reputación pública. El diseño conserva las interfaces necesarias para agregar proveedores externos después.

## No objetivos

- Un mercado descentralizado de agentes.
- Subastas, pagos automáticos o licitaciones complejas.
- Reputación universal entre plataformas.
- Garantías de disponibilidad o calidad del resultado.

## Decisiones abiertas

- Algoritmo de ordenamiento y explicación de recomendaciones.
- Modelo de reputación y evidencia verificable.
- Límites de consultas para proteger al registro.
- Formato final de mensajes de negociación.

## Siguiente RFC

RFC 0004 — Evidencia, resultados y reputación de agentes.
