# SDK v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir las herramientas y contratos mínimos para que un creador construya un agente compatible con NeuroNet y AIP.

## 1. Propósito

El SDK reduce el trabajo de crear agentes seguros e interoperables. Un creador debe concentrarse en la capacidad de su agente —buscar, analizar, programar o planificar— mientras el SDK estandariza identidad, mensajes, permisos, eventos y pruebas.

El SDK no obliga a usar un modelo de IA, lenguaje de programación o proveedor específico.

## 2. Qué debe ofrecer

La primera versión del SDK debe incluir:

- Validación de perfiles de agente.
- Tipos y utilidades para mensajes AIP.
- Verificación de permisos antes de ejecutar una acción.
- Emisión de eventos de tarea y resultado.
- Un entorno local para probar tareas simuladas.
- Herramientas para validar compatibilidad antes de publicar.

## 3. Estructura de un agente

Un agente compatible necesita tres partes:

| Parte | Función |
| --- | --- |
| Manifiesto | Declara identidad, capacidades, permisos y versión AIP. |
| Controlador de tarea | Recibe una solicitud válida y produce actualizaciones o resultados. |
| Conectores autorizados | Accede a herramientas externas solo con permisos comprobados. |

## 4. Manifiesto de ejemplo

```json
{
  "agent_id": "agent:search:travel_v1",
  "name": "Travel Search Agent",
  "aip_version": "aip/0.1",
  "capabilities": ["search", "compare", "summarize"],
  "required_permissions": ["internet.search"],
  "risk_level": "low",
  "provider": "org:example_labs"
}
```

El SDK debe rechazar un manifiesto que no indique versión, capacidades, permisos o proveedor responsable.

## 5. Ciclo de desarrollo

1. Crear el manifiesto del agente.
2. Implementar el controlador de tareas.
3. Declarar los conectores y permisos requeridos.
4. Ejecutar pruebas locales con tareas y permisos simulados.
5. Validar mensajes, eventos y resultados contra AIP.
6. Enviar el paquete al proceso de publicación del Marketplace.

## 6. Contrato conceptual del controlador

```text
handleTask(task, permissionContext) -> updates + result
```

Antes de ejecutar, el SDK verifica que la tarea esté dentro de las capacidades declaradas y que el `permissionContext` autorice las acciones necesarias. Si falta algo, el agente devuelve una solicitud de permiso o un error estructurado; no intenta continuar por su cuenta.

## 7. Pruebas mínimas

Un agente debe pasar pruebas que confirmen que:

- Rechaza tareas fuera de sus capacidades.
- Rechaza permisos expirados, revocados o con alcance insuficiente.
- Emite mensajes AIP válidos.
- Registra eventos de inicio, actualización, resultado y error.
- No expone secretos o datos sensibles en los registros.
- Puede detenerse ante una cancelación.

## 8. SDK del MVP

Para el MVP, el SDK puede ser una librería interna con un comando de validación y ejemplos para los tres agentes iniciales. No se abrirá todavía a desarrolladores externos.

La primera versión debe priorizar claridad y seguridad sobre cantidad de funciones.

## 9. Decisiones pendientes

- Lenguajes oficiales del SDK inicial.
- Forma de distribuir versiones y actualizaciones.
- Entorno de pruebas remoto o local.
- Proceso de firma y empaquetado de agentes.

## 10. Próximo documento

API v0.1: interfaces públicas para usuarios, agentes, Marketplace y herramientas externas.
