# Escalamiento v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir cómo crecer desde el MVP sin perder seguridad, claridad operativa ni control de costos.

## 1. Principio

No escalaremos usuarios, agentes o automatización antes de demostrar que el flujo básico es confiable. Cada etapa de crecimiento debe mantener permisos verificables, eventos auditables y límites de riesgo.

## 2. Etapas

| Etapa | Alcance | Prioridad |
| --- | --- | --- |
| Piloto | 5–10 usuarios y 3 agentes internos | Aprender y corregir. |
| Beta cerrada | Decenas de usuarios y catálogo curado | Estabilidad y experiencia. |
| Beta ampliada | Primeros proveedores verificados | SDK, verificación y soporte. |
| Plataforma | Agentes externos y organizaciones | Interoperabilidad y gobernanza. |

## 3. Señales para escalar

- Tareas completadas con utilidad consistente.
- Permisos entendidos y aprobados sin confusión.
- Eventos completos para investigar un problema.
- Errores controlados y tiempo de respuesta aceptable.
- Costo por tarea conocido y sostenible.

## 4. Arquitectura al crecer

El MVP empieza modular. Solo se separarán servicios cuando sea necesario por carga, aislamiento de seguridad o disponibilidad: orquestación, identidad/permisos, registro de agentes, eventos y conectores.

Se usarán colas o procesamiento asíncrono para tareas largas, límites de tasa para proteger APIs y observabilidad para detectar fallos. La base de datos se particionará o replicará únicamente tras medir cuellos de botella reales.

## 5. Operación

Cada etapa debe incluir monitoreo de disponibilidad, fallos de agentes, uso de permisos, costos y alertas de seguridad. Debe existir una forma de pausar un agente, conector o tipo de tarea sin detener toda la plataforma.

## 6. No objetivos inmediatos

- Millones de agentes o usuarios.
- Ejecución global de baja latencia.
- Automatización de alto riesgo sin supervisión.

## Siguiente documento

Adopción y Lanzamiento v0.1.
