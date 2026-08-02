# RFC 0008 — Versionado y compatibilidad AIP

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC establece cómo evoluciona AIP sin romper agentes existentes ni cambiar silenciosamente los permisos o significados de los mensajes.

## Propuesta

Cada mensaje y perfil de agente declara una versión AIP, por ejemplo `aip/0.1`. Un agente publica las versiones que acepta. Antes de una tarea, el emisor elige la versión más reciente compartida o rechaza la delegación si no hay compatibilidad.

## Reglas

- Cambios que agregan campos opcionales pueden mantenerse dentro de una versión menor compatible.
- Cambios que alteran significado, permisos, seguridad o contratos requieren una versión nueva.
- Los receptores ignoran campos opcionales desconocidos, pero rechazan campos obligatorios inválidos.
- Ninguna actualización amplía permisos existentes ni modifica tareas activas sin aprobación.
- Las versiones retiradas tienen fecha de fin y un plan de migración comunicado.

## Negociación

El perfil del agente publica `aip_versions`. El mensaje de descubrimiento o negociación indica la versión requerida. Si no existe intersección, el agente responde `agent_not_compatible` y explica las versiones que soporta.

## MVP

El MVP solo soporta `aip/0.1`, pero valida el campo de versión en todos los mensajes y perfiles. Así la evolución futura no exige rediseñar el flujo.

## Decisiones abiertas

- Política de soporte y deprecación.
- Registro público de versiones y RFC aceptados.
- Pruebas oficiales de compatibilidad para SDK.

## Siguiente paso

Preparación del piloto y validación de la documentación con escenarios de extremo a extremo.
