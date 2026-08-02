# Marketplace v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir cómo los agentes se publican, descubren y usan dentro de NeuroNet.

## 1. Propósito

El Marketplace permite que usuarios y agentes encuentren especialistas para una tarea. No es una tienda de aplicaciones: es un directorio confiable de capacidades que pueden trabajar mediante AIP.

## 2. Publicar un agente

Para publicar, el creador debe proporcionar:

- Identidad verificable del proveedor.
- Perfil de agente conforme a la Especificación v0.1.
- Capacidades, limitaciones y permisos solicitados.
- Política de datos y soporte.
- Precio, si aplica.
- Endpoint compatible con AIP.

El sistema valida que el perfil esté completo antes de hacerlo visible.

### Requisitos de entrada

Para aparecer en el Marketplace, un agente debe:

1. Tener una identidad vinculada a un proveedor responsable.
2. Declarar soporte de una versión específica de AIP.
3. Describir sus capacidades, límites y permisos requeridos.
4. Ofrecer una política de datos visible para el usuario.
5. Pasar validaciones técnicas y de seguridad proporcionales a su nivel de riesgo.

Un perfil publicado no significa que el agente sea recomendado ni que pueda recibir permisos sensibles.

## 3. Descubrimiento

Los agentes se podrán buscar por:

- Capacidad: buscar, programar, organizar, analizar, redactar, etc.
- Categoría: productividad, viajes, comercio, desarrollo, educación, entre otras.
- Idioma, país o disponibilidad.
- Costo estimado.
- Nivel de verificación y reputación.

El agente personal podrá buscar automáticamente, pero debe mostrar al usuario las opciones cuando haya costo, acceso sensible o consecuencias importantes.

## 4. Página de un agente

Cada ficha debe explicar de forma simple:

1. Qué hace y qué no hace.
2. Qué permisos puede pedir.
3. Quién lo creó.
4. Cuánto cuesta.
5. Historial y reseñas verificadas, cuando existan.
6. Cómo reportar un problema.

## 5. Confianza y verificación

El Marketplace manejará tres estados iniciales:

| Estado | Significado |
| --- | --- |
| Publicado | El perfil técnico está completo, pero no hay validación adicional. |
| Verificado | La identidad del proveedor y el funcionamiento básico fueron revisados. |
| Con historial | Tiene tareas completadas y evaluaciones verificables. |

La reputación no debe basarse solamente en estrellas. Debe considerar cumplimiento de tareas, solicitudes de permiso, errores reportados y cancelaciones.

### Riesgo del agente

Además de su estado de verificación, cada agente declara un nivel de riesgo:

| Nivel | Ejemplo | Requisito mínimo |
| --- | --- | --- |
| Bajo | Buscar información pública o resumir texto. | Perfil completo y permisos limitados. |
| Medio | Crear archivos o usar datos privados autorizados. | Proveedor verificado y registro de actividad. |
| Alto | Pagos, mensajes externos o acciones irreversibles. | No forma parte del MVP; requerirá revisión y aprobación reforzada. |

## 6. Pagos iniciales

El MVP puede empezar con agentes gratuitos o de precio fijo. Los pagos por uso, suscripciones, reparto de ingresos y disputas se diseñarán después.

Antes de contratar un agente pagado, el usuario debe ver el costo máximo o la forma clara de calcularlo.

## 7. Protección del usuario

- Ningún agente se activa con permisos sensibles sin consentimiento.
- Los costos deben aparecer antes de iniciar una tarea pagada.
- El usuario puede detener una tarea y revocar permisos.
- Se debe poder reportar un agente, resultado o cobro.
- Las acciones relevantes deben quedar en el registro de actividad.
- La ficha debe indicar claramente el proveedor, versión del agente y nivel de riesgo.
- Un usuario puede revisar y revocar los permisos que otorgó a un agente desde el historial.
- Un agente suspendido por seguridad deja de aparecer en resultados nuevos y no recibe tareas activas.

## 7.1 Ciclo de vida de un agente

```mermaid
flowchart LR
    D["Borrador"] --> V["Validación técnica"]
    V --> P["Publicado"]
    P --> VE["Verificado"]
    VE --> S["Suspendido"]
    S --> V
```

La suspensión puede ocurrir por un problema de seguridad, incumplimiento de la política o una investigación abierta. La publicación solo se restaura después de revisar la causa.

## 8. MVP del Marketplace

La primera versión tendrá un catálogo pequeño y curado: el agente personal, buscador y programador. No habrá publicación abierta hasta validar seguridad, calidad y experiencia de uso.

El catálogo mostrará la versión de AIP compatible, los permisos que podría solicitar y el historial básico de cada agente. No almacenará datos privados de tareas en las fichas públicas.

## 9. Métricas iniciales

- Porcentaje de tareas completadas.
- Tiempo hasta el primer resultado útil.
- Tasa de aprobación y revocación de permisos.
- Calificación posterior a una tarea completada.
- Número de errores o reportes por agente.

## 10. Resultado de esta revisión

El Marketplace no es solo un catálogo: es la capa de descubrimiento y responsabilidad del ecosistema. AIP conecta a los agentes; el Marketplace permite encontrarlos con contexto de identidad, riesgo y confianza.

## 11. Próximo documento

SDK v0.1: las herramientas y contratos que un creador necesita para construir un agente compatible con NeuroNet.
