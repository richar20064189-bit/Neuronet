# RFC 0001 — Identidad y firma de permisos

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-01

## Resumen

Este RFC propone que cada actor de NeuroNet tenga una identidad verificable y que cada permiso se represente como un token firmado, limitado y temporal. Los servicios y agentes deben validar ese token antes de realizar una acción protegida.

## Problema

AIP necesita permitir delegación entre usuario, agente personal y agentes especializados sin convertir un permiso inicial en acceso ilimitado. Un receptor debe poder comprobar quién emitió el permiso, para qué tarea aplica, qué autoriza y si sigue activo.

## Propuesta

### Identidad

Cada persona, organización y agente tendrá:

- Un identificador estable (`person:`, `org:`, `agent:`).
- Un par de claves o credencial verificable administrada por su proveedor de identidad.
- Un documento de perfil público con versión, proveedor y capacidades aplicables en el caso de agentes.

La clave privada o secreto equivalente nunca se envía en mensajes AIP. Solo se usa para demostrar que el emisor controla la identidad.

### Token de permiso

Un permiso se entrega como un token firmado con los siguientes campos mínimos:

```json
{
  "version": "aip/0.1",
  "permission_id": "perm_123",
  "issuer": "person:ana_123",
  "subject": "agent:personal:ana",
  "task_id": "task_456",
  "purpose": "investigar opciones de software",
  "actions": ["internet.search", "draft.proposal"],
  "data_scope": ["project_requirements"],
  "delegation": "limited",
  "issued_at": "2026-08-01T12:00:00Z",
  "expires_at": "2026-08-01T14:00:00Z",
  "token_id": "token_789"
}
```

La firma cubre todo el contenido del permiso. Si un campo cambia, la firma deja de ser válida.

### Delegación limitada

El agente personal puede crear un subpermiso para un agente especializado solo si:

1. El permiso original permite delegación.
2. El subpermiso tiene el mismo o menor alcance de acciones, datos, costo y tiempo.
3. El subpermiso mantiene la referencia al permiso original.
4. El subpermiso expira antes o al mismo tiempo que el permiso original.

## Validación

Antes de usar un permiso, el receptor debe comprobar:

1. La firma del emisor es válida.
2. El permiso no está vencido ni revocado.
3. El actor receptor coincide con `subject`.
4. La acción solicitada está en `actions`.
5. La tarea activa coincide con `task_id`.
6. La delegación, si existe, no amplía el alcance original.

Si alguna verificación falla, se responde con `permission_denied` o `permission_expired` y se registra un evento de seguridad.

## Revocación

La plataforma mantiene un registro de permisos revocados. Un permiso válido criptográficamente sigue siendo inválido si aparece revocado. Las integraciones deben consultar este estado antes de una acción protegida.

Para el MVP, la consulta de revocación puede ser centralizada. Una solución distribuida se evaluará cuando exista necesidad real de operación entre redes.

## No objetivos de esta versión

- Elegir un algoritmo criptográfico definitivo.
- Resolver identidad descentralizada entre todos los proveedores.
- Permitir permisos permanentes.
- Delegar pagos, contratos o acciones irreversibles.

## Alternativas consideradas

### Sesiones internas sin token firmado

Es más simple para un prototipo, pero dificulta la interoperabilidad y no deja claro qué permiso viaja con una delegación entre agentes.

### Permisos ilimitados por usuario

Reduce fricción inicial, pero contradice el principio de control y aumenta mucho el riesgo de abuso. Se rechaza.

## Consecuencias

La implementación necesita un servicio de identidad, emisión y validación de permisos, y un registro de revocación. A cambio, AIP obtiene una base clara para la colaboración segura entre agentes.

## Decisiones abiertas

- Formato exacto de token y algoritmo de firma.
- Mecanismo de distribución de claves públicas.
- Frecuencia de consulta de revocación.
- Proceso de recuperación de identidad comprometida.

## Siguiente RFC

RFC 0002 — Formato de mensajes AIP y ciclo de vida de tareas.
