# API v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir las interfaces públicas iniciales de NeuroNet sin exponer datos ni acciones fuera de autorización.

## 1. Principios

1. Toda API tiene versión explícita.
2. Cada solicitud autenticada identifica a su actor.
3. Las acciones protegidas validan permisos antes de ejecutarse.
4. Las respuestas no revelan datos que el solicitante no necesita.
5. Cada operación relevante puede relacionarse con una tarea y evento de actividad.

## 2. Audiencias

| API | Quién la usa | Propósito |
| --- | --- | --- |
| API de usuario | Aplicación web o móvil | Crear tareas, aprobar planes, revisar actividad y permisos. |
| API de agentes | Agentes compatibles con AIP | Recibir tareas, actualizar estado y entregar resultados. |
| API de Marketplace | Creadores y catálogo | Publicar, validar y descubrir agentes. |
| API de conectores | Servicios externos autorizados | Ejecutar una acción limitada mediante permisos válidos. |

## 3. Convenciones

Las rutas iniciales usarán el prefijo `/v1`. Las peticiones y respuestas usarán JSON. Cada petición incluirá un identificador de correlación para conectar la operación con eventos y diagnósticos.

Las credenciales se envían únicamente por encabezados protegidos, nunca como parámetros de URL.

## 4. API de usuario

| Método y ruta | Uso |
| --- | --- |
| `POST /v1/tasks` | Crear una tarea con un objetivo. |
| `GET /v1/tasks/{task_id}` | Consultar estado, plan y resultados. |
| `POST /v1/tasks/{task_id}/approve` | Aprobar un plan o paso que requiere confirmación. |
| `POST /v1/tasks/{task_id}/cancel` | Detener una tarea activa. |
| `GET /v1/tasks/{task_id}/events` | Ver el historial de actividad. |
| `GET /v1/permissions` | Consultar permisos activos del usuario. |
| `POST /v1/permissions/{permission_id}/revoke` | Revocar un permiso. |

### Ejemplo: crear una tarea

```json
POST /v1/tasks

{
  "goal": "Crear una propuesta para una aplicación de citas",
  "context": {
    "language": "es",
    "constraints": ["sin pagos", "primer prototipo web"]
  }
}
```

La respuesta devuelve `task_id`, estado inicial y un plan pendiente de aprobación si la tarea lo requiere.

## 5. API de agentes

Los agentes usan AIP para el contenido de tareas. La API administra la entrega y estado de esos mensajes.

| Método y ruta | Uso |
| --- | --- |
| `POST /v1/agent/tasks` | Recibir una tarea asignada. |
| `POST /v1/agent/tasks/{task_id}/updates` | Emitir una actualización de progreso. |
| `POST /v1/agent/tasks/{task_id}/result` | Entregar un resultado. |
| `POST /v1/agent/tasks/{task_id}/error` | Informar un bloqueo o error. |
| `POST /v1/agent/permissions/check` | Validar un permiso antes de una acción protegida. |

La plataforma valida identidad del agente, compatibilidad AIP y permiso antes de aceptar una operación.

## 6. API de Marketplace

| Método y ruta | Uso |
| --- | --- |
| `POST /v1/agents` | Enviar un agente para validación o publicación. |
| `GET /v1/agents` | Buscar agentes por capacidad, riesgo o proveedor. |
| `GET /v1/agents/{agent_id}` | Consultar perfil y compatibilidad. |
| `POST /v1/agents/{agent_id}/report` | Reportar un problema de seguridad o calidad. |
| `POST /v1/agents/{agent_id}/suspend` | Suspender un agente; solo para actores autorizados. |

## 7. Errores comunes

| Código | Significado |
| --- | --- |
| `invalid_request` | Faltan datos o el formato es inválido. |
| `unauthenticated` | No se pudo comprobar la identidad del actor. |
| `permission_denied` | El permiso no autoriza la acción solicitada. |
| `permission_expired` | El permiso venció o fue revocado. |
| `task_not_found` | La tarea no existe o no es accesible para el actor. |
| `agent_not_compatible` | El agente no cumple la versión AIP requerida. |
| `approval_required` | La acción necesita aprobación adicional del usuario. |

## 8. Límites del MVP

En el MVP, las APIs serán internas y los tres agentes iniciales usarán autenticación controlada por la plataforma. No habrá acceso público, pagos ni conectores de alto riesgo.

## 9. Próximo documento

Estrategia de desarrollo y lanzamiento: cerrar el roadmap documental y convertirlo en entregables de producto, pruebas y aprendizaje con usuarios.
