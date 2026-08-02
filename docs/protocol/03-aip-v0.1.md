# AIP v0.1 — Agent Interaction Protocol

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir una forma común y segura para que agentes intercambien tareas y resultados.

## 1. Qué es AIP

AIP es el protocolo de comunicación de NeuroNet. No define cómo piensa un agente ni qué modelo de IA usa; define cómo se identifica, descubre otros agentes, solicita trabajo, recibe permisos y entrega resultados.

## 2. Principios

1. Cada mensaje tiene un emisor identificable.
2. Cada tarea tiene un objetivo, alcance y estado claros.
3. Un agente solo recibe los permisos necesarios.
4. Las acciones importantes quedan registradas.
5. El usuario puede revisar, aprobar o detener una tarea.

## 3. Identidad mínima

Cada agente tendrá un identificador único y un perfil público con:

- Nombre y proveedor.
- Capacidades ofrecidas.
- Permisos que puede solicitar.
- Precio o forma de cobro, si aplica.
- Método de contacto AIP.

## 4. Tipos de mensaje

| Tipo | Uso |
| --- | --- |
| `discover` | Buscar agentes que puedan realizar una tarea. |
| `proposal` | Proponer una forma de resolverla, con costo y condiciones. |
| `task.request` | Solicitar formalmente una tarea. |
| `task.accepted` | Confirmar que la tarea fue aceptada. |
| `permission.request` | Pedir acceso o aprobación adicional. |
| `task.update` | Informar avance, bloqueo o cambio relevante. |
| `task.result` | Entregar el resultado final. |
| `task.error` | Informar un error y una posible solución. |
| `task.cancel` | Detener una tarea. |

## 5. Estructura base de un mensaje

```json
{
  "version": "aip/0.1",
  "message_id": "msg_123",
  "type": "task.request",
  "from": "agent:personal:ana",
  "to": "agent:search:travel",
  "task_id": "task_456",
  "timestamp": "2026-08-01T12:00:00Z",
  "permission_token": "perm_limited_token",
  "payload": {
    "goal": "Encontrar vuelos a Guatemala",
    "constraints": {
      "budget": 500,
      "currency": "USD"
    }
  }
}
```

## 6. Ciclo de una tarea

1. El agente personal descubre agentes adecuados.
2. Elige una propuesta o pide aprobación del usuario.
3. Envía `task.request` con permisos mínimos.
4. El agente receptor responde `task.accepted`, actualizaciones o solicitudes de permiso.
5. Al terminar, entrega `task.result` con evidencia o referencias.
6. El sistema registra el resultado y cierra la tarea.

## 7. Permisos

Los permisos deben ser específicos, temporales y revocables. Ejemplos:

- Leer disponibilidad de calendario.
- Buscar opciones públicas en internet.
- Crear un borrador de correo.
- Reservar un servicio hasta un monto definido.

Un permiso nunca debe dar acceso ilimitado por defecto.

## 8. Errores y confianza

Si un agente no puede cumplir una tarea, debe enviar `task.error` con una causa clara: permiso insuficiente, datos faltantes, servicio no disponible o tarea fuera de su capacidad.

La confianza se construirá con identidad verificable, historial de resultados, cumplimiento de permisos y evaluaciones de usuarios. AIP v0.1 no asigna una puntuación única de confianza; solo conserva los datos necesarios para calcularla después.

## 9. Límites de AIP v0.1

Esta versión no resuelve pagos, contratos, reputación avanzada ni comunicación entre diferentes redes. Su meta es probar que agentes básicos pueden coordinar tareas de manera clara y segura.

## 10. Próximo documento

Especificación del Agente v0.1: qué puede hacer un agente, qué información declara y cómo opera dentro de NeuroNet.
