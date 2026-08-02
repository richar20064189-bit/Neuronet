# Arquitectura General v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Explicar cómo el sistema transforma una intención humana en acciones coordinadas y verificables.

## 1. Principio de funcionamiento

El usuario expresa un objetivo en lenguaje natural. Su agente personal lo interpreta, propone un plan y solicita los permisos necesarios. Después encuentra agentes o servicios especializados, les delega tareas y devuelve un resultado comprensible para el usuario.

## 2. Componentes principales

### Usuario

Define el objetivo, revisa propuestas y aprueba acciones sensibles, pagos o uso de datos.

### Agente personal

Es la puerta de entrada. Entiende el contexto del usuario, crea el plan de trabajo, pide permisos y coordina a otros agentes.

### Orquestador

Divide un objetivo en tareas, controla el estado de cada una y maneja fallos o cambios de plan. En el MVP puede vivir dentro del agente personal.

### Registro de agentes

Un directorio donde los agentes publican qué hacen, qué permisos requieren, cuánto cuestan y cómo pueden ser contactados.

### Identidad y permisos

Verifica quién es cada usuario, agente o servicio. Emite permisos limitados para que un agente solo pueda realizar la acción autorizada.

### Conectores de servicios

Adaptadores que permiten a los agentes usar servicios existentes —calendario, correo, pagos, búsqueda, documentos o APIs empresariales— sin exponer más datos de los necesarios.

### Registro de actividad

Guarda una evidencia verificable de las decisiones, permisos y resultados relevantes. No debe almacenar datos privados innecesarios.

## 3. Flujo básico

```mermaid
flowchart LR
    U["Usuario"] --> P["Agente personal"]
    P --> O["Orquestador"]
    O --> R["Registro de agentes"]
    O --> I["Identidad y permisos"]
    O --> A["Agentes especializados"]
    A --> C["Conectores de servicios"]
    A --> L["Registro de actividad"]
    O --> P
    P --> U
```

## 4. Ejemplo

El usuario dice: **“Quiero organizar un viaje a Antigua Guatemala.”**

1. El agente personal pregunta fechas, presupuesto y preferencias.
2. El orquestador solicita opciones a agentes de transporte, hospedaje y actividades.
3. El usuario compara una propuesta consolidada.
4. Antes de reservar o pagar, el sistema pide aprobación explícita.
5. Los agentes ejecutan las reservas mediante conectores autorizados.
6. El usuario recibe el itinerario y un historial de lo realizado.

## 5. Límites iniciales

En la primera versión, NeuroNet no permitirá que los agentes gasten dinero, firmen contratos ni compartan información sensible sin una confirmación clara del usuario.

## 6. MVP de arquitectura

El MVP tendrá solo tres tipos de agente:

1. **Agente personal:** entiende la intención y coordina.
2. **Agente buscador:** encuentra y compara información.
3. **Agente programador:** crea o modifica software bajo instrucciones aprobadas.

Todos usarán identidad, permisos básicos y un registro de actividad.

## 7. Decisiones pendientes

- Cómo será la identidad de usuarios y agentes.
- Qué formato usarán los mensajes entre agentes.
- Cómo se evaluará la confianza de un agente.
- Qué datos deben quedar en el registro de actividad.
- Cómo funcionarán pagos y comisiones.

## 8. Próximo documento

Definir AIP v0.1: el protocolo de mensajes, descubrimiento, permisos, resultados y errores entre agentes.
