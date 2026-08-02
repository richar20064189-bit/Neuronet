# Base de Datos v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir el modelo de información mínimo para el MVP, priorizando trazabilidad, privacidad y control del usuario.

## 1. Principios

1. Guardar solo la información necesaria para ejecutar y explicar una tarea.
2. Separar datos de identidad, permisos, tareas y actividad.
3. No guardar secretos o credenciales externas en texto plano.
4. Permitir eliminar o anonimizar datos cuando la política y la ley lo requieran.
5. Registrar referencias y evidencia, no duplicar información privada innecesariamente.

## 2. Entidades principales

| Entidad | Propósito |
| --- | --- |
| Usuario | Representa a una persona que crea tareas y concede permisos. |
| Organización | Representa al responsable de uno o más agentes. |
| Agente | Declara identidad, capacidades, versión y estado de un agente. |
| Tarea | Registra el objetivo principal solicitado por un usuario. |
| Plan | Contiene los pasos propuestos para completar una tarea. |
| Subtarea | Parte de una tarea delegada a un agente específico. |
| Permiso | Define una autorización limitada, temporal y revocable. |
| Evento | Evidencia una acción o cambio de estado relevante. |
| Resultado | Resume la salida de una tarea o subtarea y referencia sus archivos. |
| Conector | Describe una integración externa autorizada. |

## 3. Relación entre entidades

```mermaid
erDiagram
    USUARIO ||--o{ TAREA : crea
    ORGANIZACION ||--o{ AGENTE : opera
    TAREA ||--|| PLAN : tiene
    TAREA ||--o{ SUBTAREA : contiene
    AGENTE ||--o{ SUBTAREA : ejecuta
    TAREA ||--o{ PERMISO : autoriza
    PERMISO ||--o{ EVENTO : registra_uso
    TAREA ||--o{ EVENTO : genera
    TAREA ||--o{ RESULTADO : entrega
    AGENTE ||--o{ CONECTOR : usa
```

## 4. Campos mínimos

### Usuario

`id`, `display_name`, `created_at`, `verification_status`, `privacy_preferences`.

### Agente

`id`, `organization_id`, `name`, `version`, `capabilities`, `required_permissions`, `status`.

### Tarea

`id`, `user_id`, `goal`, `status`, `created_at`, `updated_at`, `expires_at`.

Estados iniciales: `draft`, `awaiting_approval`, `running`, `completed`, `blocked`, `cancelled`.

### Permiso

`id`, `task_id`, `issued_by`, `granted_to`, `actions`, `data_scope`, `limits`, `status`, `expires_at`, `revoked_at`.

### Evento

`id`, `task_id`, `actor_id`, `type`, `timestamp`, `permission_id`, `summary`, `evidence_reference`.

### Resultado

`id`, `task_id`, `agent_id`, `status`, `summary`, `data_reference`, `created_at`.

## 5. Clasificación de datos

| Nivel | Ejemplos | Tratamiento |
| --- | --- | --- |
| Público | Perfil de un agente, capacidades y versión. | Puede mostrarse en el registro. |
| Privado | Objetivo de una tarea, preferencias del usuario. | Solo accesible con permiso aplicable. |
| Sensible | Credenciales, documentos personales, datos financieros. | Cifrado, acceso mínimo y aprobación explícita. |
| Auditoría | Eventos, permisos usados, estados. | Inmutable o con historial de cambios. |

## 6. Retención y eliminación

Las tareas y resultados deben tener una política de retención visible para el usuario. Los datos temporales de una tarea se eliminan al vencer o revocar el permiso, salvo la evidencia mínima necesaria para seguridad, auditoría o cumplimiento legal.

El usuario debe poder solicitar la eliminación de sus datos no esenciales y ver qué información se conserva.

## 7. MVP

El MVP usará una base de datos relacional única con las entidades anteriores. Archivos y resultados grandes se guardarán fuera de la base principal y se referenciarán desde `Resultado` o `Evento`.

## 8. Decisiones pendientes

- Motor de base de datos y proveedor de almacenamiento.
- Esquema de cifrado y gestión de claves.
- Tiempo exacto de retención por tipo de dato.
- Estrategia de migración cuando los módulos se separen en servicios.

## 9. Próximo documento

Eventos v0.1: formato, tipos y uso del historial verificable que conecta a todos los componentes.
