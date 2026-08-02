# Checklist de Pruebas de Extremo a Extremo v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Verificar el flujo completo del MVP antes de invitar participantes al piloto.

## Cómo usar este documento

Cada prueba debe ejecutarse en un entorno de prueba con una tarea ficticia. Marcar resultado, fecha, responsable y evidencia. Un fallo de seguridad o permisos bloquea el piloto hasta corregirse.

## 1. Creación y planificación

- [ ] Una persona puede crear una tarea con un objetivo claro.
- [ ] El sistema asigna un identificador único a la tarea.
- [ ] El agente personal propone un plan antes de delegar trabajo.
- [ ] El usuario puede editar, rechazar o aprobar el plan.
- [ ] El historial muestra la creación y aprobación o rechazo del plan.

## 2. Identidad y agentes

- [ ] El sistema identifica al usuario que creó la tarea.
- [ ] Cada agente muestra identidad, proveedor, capacidades y versión AIP.
- [ ] No se puede asignar una tarea a un agente suspendido o incompatible.
- [ ] Un agente rechaza una tarea fuera de sus capacidades declaradas.

## 3. Permisos

- [ ] El sistema explica el permiso en lenguaje claro antes de pedir aprobación.
- [ ] Un permiso indica acción, propósito, duración y agente autorizado.
- [ ] El agente buscador recibe solo el permiso de bajo riesgo necesario.
- [ ] Un permiso vencido bloquea una nueva acción.
- [ ] Un permiso revocado bloquea tareas o subtareas dependientes.
- [ ] Una acción de pago, envío externo o datos sensibles exige nueva aprobación y está deshabilitada en el MVP.

## 4. Mensajes AIP y eventos

- [ ] La delegación genera un `task.request` válido.
- [ ] El agente receptor responde con aceptación, actualización, resultado o error.
- [ ] Cada mensaje relevante se muestra como evento en la línea de tiempo.
- [ ] Mensajes repetidos no causan una acción duplicada.
- [ ] Un error estructurado muestra causa y siguiente paso comprensible.
- [ ] La cancelación se propaga a las subtareas activas.

## 5. Resultados

- [ ] El resultado incluye resumen, limitaciones y siguientes pasos.
- [ ] Las fuentes o evidencia se presentan cuando existan.
- [ ] El usuario diferencia entre sugerencias y acciones confirmadas.
- [ ] El usuario puede aceptar el resultado, marcarlo incompleto o reportar un problema.

## 6. Privacidad y seguridad

- [ ] No se permiten datos sensibles en el escenario de prueba.
- [ ] Secretos, tokens y credenciales no aparecen en interfaz, eventos ni registros.
- [ ] Un actor sin autorización recibe un error sin información privada adicional.
- [ ] La aplicación conserva solo datos necesarios para la tarea de prueba.
- [ ] Se puede eliminar la información de prueba no esencial al finalizar.

## 7. Experiencia de usuario

- [ ] El usuario puede explicar el estado actual de la tarea.
- [ ] Los permisos y costos —si se muestran— son comprensibles.
- [ ] La interfaz funciona en pantalla de escritorio y móvil básico.
- [ ] Un usuario puede completar el flujo sin instrucciones técnicas externas.
- [ ] Los mensajes de error no culpan al usuario y sugieren una acción posible.

## 8. Criterio de aprobación

El piloto puede comenzar cuando todas las pruebas críticas de identidad, permisos, eventos, cancelación, privacidad y resultados estén aprobadas. Los problemas no críticos deben tener responsable y fecha de corrección definidos.

## 9. Registro de ejecución

| Fecha | Escenario | Responsable | Resultado | Evidencia / observación |
| --- | --- | --- | --- | --- |
|  |  |  |  |  |

## 10. Próximo paso

Implementar el flujo local completo conforme a este checklist, empezando por persistir tareas, planes y eventos.
