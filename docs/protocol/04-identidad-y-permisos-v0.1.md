# Identidad y Permisos v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir cómo se identifican las personas, agentes y organizaciones, y cómo se autoriza una acción dentro de NeuroNet.

## 1. Principio central

Ningún agente debe poder realizar una acción relevante solo porque recibió una instrucción. Debe poder demostrar quién le delegó la tarea, qué permiso recibió, para qué propósito, durante cuánto tiempo y bajo qué límites.

La identidad responde **quién es** una entidad. El permiso responde **qué puede hacer** esa entidad en un contexto específico.

## 2. Tipos de identidad

NeuroNet reconoce tres identidades principales:

| Identidad | Ejemplo | Responsabilidad |
| --- | --- | --- |
| Persona | Una usuaria que organiza un viaje | Decide objetivos, datos y aprobaciones. |
| Agente | Agente personal o buscador | Ejecuta tareas solo dentro de sus capacidades y permisos. |
| Organización | Empresa que publica un agente | Responde por el agente, su operación y sus políticas. |

Un agente siempre debe estar vinculado a una organización o persona responsable, aunque opere de forma autónoma dentro de una tarea.

## 3. Identificador único

Cada entidad tendrá un identificador estable y verificable:

```text
person:ana_123
agent:search:travel_v1
org:example_labs
service:calendar:google
```

El identificador no debe exponer datos personales. Los datos de contacto, verificación y políticas se consultan a través de un perfil autorizado.

## 4. Verificación de identidad

La verificación tendrá niveles, no un único estado:

| Nivel | Significado |
| --- | --- |
| Declarada | La entidad creó un perfil, sin validación adicional. |
| Verificada | Se comprobó la identidad del proveedor o persona con el método definido por la plataforma. |
| Confiable | Tiene historial suficiente de operación segura y cumplimiento. |

Un agente puede operar con identidad declarada en pruebas limitadas, pero acciones sensibles requerirán un proveedor verificado.

## 4.1 Autenticación y protección de credenciales

Una identidad debe demostrar que controla sus credenciales antes de iniciar una sesión o firmar una solicitud. En el MVP, las sesiones de usuarios y agentes deben ser temporales y revocables.

Las credenciales, claves y tokens no se guardan en código, mensajes AIP ni registros de actividad. Solo se almacena la referencia o metadato necesario para verificar que una autorización existió.

Las solicitudes entre componentes deben incluir una prueba verificable de origen. Si esta prueba falta, expiró o no coincide con la identidad declarada, la solicitud se rechaza y se registra un evento de seguridad.

## 5. Delegación de permisos

Una persona puede delegar una acción a su agente personal. El agente personal puede delegar una subtarea a otro agente, pero nunca puede otorgarle más alcance del que recibió.

```mermaid
flowchart LR
    U["Usuario"] -->|"Permiso limitado"| P["Agente personal"]
    P -->|"Subpermiso igual o menor"| A["Agente especializado"]
    A -->|"Acción autorizada"| S["Servicio conectado"]
```

Este principio se llama **delegación limitada**: cada paso conserva o reduce el alcance del permiso original.

## 6. Estructura de un permiso

Un permiso debe incluir como mínimo:

```json
{
  "permission_id": "perm_123",
  "issued_by": "person:ana_123",
  "granted_to": "agent:personal:ana",
  "purpose": "organizar un viaje",
  "actions": ["search.flights", "draft.itinerary"],
  "data_scope": ["travel_preferences"],
  "limits": {
    "max_amount": 0,
    "expires_at": "2026-08-02T12:00:00Z"
  },
  "delegation": "limited",
  "status": "active"
}
```

## 7. Reglas obligatorias

Todo permiso debe ser:

1. **Específico:** describe acciones concretas, no acceso general.
2. **Limitado:** incluye alcance, datos permitidos y duración.
3. **Revocable:** la persona puede cancelarlo en cualquier momento.
4. **Trazable:** cada uso deja una evidencia verificable.
5. **Comprensible:** debe mostrarse en lenguaje claro antes de aprobarse.

Además, cada uso del permiso debe validar que:

- El permiso está activo y no ha expirado.
- El actor que lo presenta es quien lo recibió o una delegación permitida.
- La acción y los datos solicitados están dentro del alcance aprobado.
- La tarea asociada sigue activa.
- No existe una revocación o alerta de seguridad que lo bloquee.

## 8. Acciones que siempre requieren aprobación explícita

Aunque un agente tenga permisos activos, deberá pedir una nueva aprobación para:

- Gastar dinero o confirmar un pago.
- Firmar, aceptar contratos o compromisos legales.
- Enviar comunicaciones externas en nombre del usuario.
- Compartir datos sensibles con un tercero.
- Crear, borrar o modificar información importante fuera de la tarea.

## 9. Revocación y expiración

El usuario puede revocar un permiso desde su historial de actividad. Cuando se revoca:

1. El agente deja de iniciar acciones nuevas con ese permiso.
2. Las subtareas activas reciben una orden de cancelación.
3. El sistema registra la revocación y el estado final de cada subtarea.
4. Los datos temporales se eliminan según la política de retención aplicable.

Todos los permisos deben expirar automáticamente. Un permiso permanente no forma parte de AIP v0.1.

## 9.1 Compromiso de identidad o permiso

Si se sospecha que una identidad, sesión o permiso fue comprometido, el sistema debe poder bloquearlo de inmediato. La respuesta mínima es:

1. Marcar la credencial o permiso como suspendido.
2. Rechazar nuevas solicitudes vinculadas a él.
3. Cancelar delegaciones activas derivadas de ese permiso.
4. Crear un evento de seguridad para investigación.
5. Pedir al usuario o proveedor que vuelva a verificar su identidad antes de reactivar el acceso.

## 10. Ejemplo práctico

Una usuaria pide: “Busca tres opciones de hotel en Antigua Guatemala”.

El agente personal obtiene permiso solo para buscar información pública y usar las preferencias de viaje autorizadas. Puede delegar la búsqueda al agente buscador, pero no puede reservar, pagar ni compartir datos privados. Al mostrar las tres opciones, el permiso se da por terminado o expira.

## 11. Decisiones pendientes

- Método criptográfico y formato de firma de identidades y permisos.
- Duración máxima de sesiones y permisos por tipo de acción.
- Proceso de verificación reforzada para acciones de alto riesgo.
- Proceso de recuperación de una cuenta o identidad comprometida.
- Políticas de retención y eliminación de evidencia.
- Integración con identidades externas de empresas y servicios.

## 12. Resultado de esta versión

Identidad y Permisos v0.1 establece el control de acceso básico de NeuroNet. AIP deberá usar estas reglas para validar cada mensaje y delegación entre agentes.

## 13. Próximo documento

Marketplace v0.1: comenzar la fase de Plataforma definiendo publicación, descubrimiento y confianza de agentes. Ese borrador ya existe y será revisado antes de continuar con SDK y API.
