# MVP v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Validar que una persona puede delegar una tarea a un agente personal y recibir un resultado útil, trazable y bajo control.

## 1. Pregunta que el MVP debe responder

¿Las personas confían y obtienen valor cuando un agente personal coordina agentes especializados para resolver una tarea real?

## 2. Caso de uso inicial

**Investigación de una tarea de software.**

El usuario describe una necesidad, por ejemplo: “Quiero una página para registrar clientes y citas”. El agente personal aclara el objetivo, el agente buscador investiga opciones y el agente programador genera una propuesta técnica o un primer proyecto. El usuario revisa y aprueba cada paso relevante.

Este caso permite probar coordinación, búsqueda, creación de software y permisos sin requerir pagos o acceso a cuentas sensibles.

## 3. Funciones incluidas

### Para el usuario

- Iniciar una tarea con lenguaje natural.
- Ver el plan propuesto antes de ejecutar acciones.
- Aprobar o rechazar permisos y etapas importantes.
- Ver el estado y el historial de la tarea.
- Recibir un resultado final con archivos, enlaces o resumen.

### Para los agentes

- Agente personal que crea y coordina el plan.
- Agente buscador que encuentra y resume información.
- Agente programador que genera una propuesta o código inicial.
- Mensajes básicos mediante AIP v0.1.
- Registro de actividad por tarea.

### Para la plataforma

- Identidad básica de usuario y agente.
- Permisos temporales por tarea.
- Directorio interno de los tres agentes del MVP.
- Panel simple para observar tareas y errores.

## 3.1 Decisiones de protocolo para el MVP

- Los agentes usan los mensajes AIP `task.request`, `task.update`, `task.result` y `task.error`.
- Cada tarea tiene un identificador único y una línea de tiempo de eventos.
- Los permisos son específicos, temporales, revocables y con delegación limitada.
- El catálogo de agentes es interno y solo contiene agentes curados por la plataforma.
- Los agentes declaran su perfil, capacidades y versión AIP mediante el contrato del SDK.
- La aplicación se comunica con la plataforma mediante la API v1 interna.

## 4. Fuera del MVP

- Marketplace abierto a terceros.
- Pagos, comisiones y suscripciones.
- Agentes que compren, reserven o firmen contratos.
- Memoria permanente compleja.
- Reputación pública avanzada.
- Comunicación entre redes externas.
- Automatizaciones sin supervisión humana.
- Publicación abierta de agentes o acceso público al SDK.
- Acciones que requieran identidad reforzada o tratamiento de datos altamente sensibles.

## 5. Flujo del MVP

```mermaid
flowchart LR
    U["Usuario"] --> P["Agente personal"]
    P --> A["Plan y aprobación"]
    A --> B["Agente buscador"]
    B --> C["Agente programador"]
    C --> R["Resultado e historial"]
    R --> U
```

## 6. Criterios de éxito

El MVP se considerará útil si:

1. Un usuario completa una tarea sin necesitar usar varias herramientas por separado.
2. El usuario entiende qué hicieron los agentes y por qué.
3. Ninguna acción relevante ocurre sin autorización.
4. El resultado final sirve para avanzar en el objetivo del usuario.
5. Los fallos quedan visibles y permiten mejorar el flujo.

## 6.1 Criterios de seguridad

El MVP no se considera listo si:

- Un agente puede usar un permiso vencido, revocado o fuera de alcance.
- Una acción relevante no aparece en el historial de la tarea.
- Un usuario no puede cancelar una tarea o revocar un permiso.
- Secretos o datos sensibles se exponen en la interfaz, eventos o registros técnicos.

## 7. Métricas iniciales

- Tareas iniciadas y completadas.
- Tiempo hasta una primera propuesta útil.
- Porcentaje de tareas que requieren intervención manual.
- Porcentaje de usuarios que aprueban el plan sugerido.
- Satisfacción del usuario al finalizar.

## 8. Orden de construcción

1. Interfaz para crear y revisar una tarea.
2. Agente personal con plan simple.
3. Registro interno del agente buscador y programador.
4. Mensajes AIP básicos entre los tres agentes.
5. Permisos y registro de actividad.
6. Pruebas con tareas reales de un grupo pequeño.

## 8.1 Prueba de extremo a extremo

La demostración mínima debe completar este recorrido:

1. La persona crea una tarea de software.
2. El agente personal produce un plan.
3. La persona aprueba el plan y un permiso de bajo riesgo.
4. El agente buscador entrega fuentes o alternativas.
5. El agente programador entrega una propuesta o código inicial.
6. La aplicación muestra resultado, permisos usados y eventos de la tarea.
7. La persona puede aceptar el resultado, cancelar o revocar permisos en cualquier momento antes del cierre.

## 9. Resultado de la consolidación

El MVP no intenta demostrar una red global de agentes. Demuestra una unidad pequeña pero completa de NeuroNet: intención humana, plan, autorización, colaboración entre agentes y resultado verificable.

## 10. Próximo documento

Plan de desarrollo v0.1: revisar el plan existente y convertir esta definición en tareas de implementación, pruebas y lanzamiento piloto.
