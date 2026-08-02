# Microservicios v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Dividir las responsabilidades de la plataforma para que cada componente tenga un límite claro, pueda evolucionar sin romper el resto y mantenga la seguridad del sistema.

## 1. Principio de diseño

NeuroNet no debe empezar con muchos servicios separados. El MVP puede iniciar como una aplicación modular. Esta arquitectura define los límites lógicos que se convertirán en microservicios solo cuando el uso, seguridad o escala lo justifiquen.

## 2. Servicios principales

| Servicio | Responsabilidad | No debe hacer |
| --- | --- | --- |
| Identidad | Gestionar identidad, sesiones y verificación de personas, agentes y organizaciones. | Ejecutar tareas de agentes. |
| Permisos | Crear, validar, delegar y revocar permisos. | Guardar contenido completo de tareas. |
| Orquestación | Crear planes, distribuir subtareas y controlar sus estados. | Decidir identidad o emitir permisos propios. |
| Registro de agentes | Publicar, buscar y consultar perfiles y capacidades de agentes. | Ejecutar agentes. |
| Ejecución de agentes | Ejecutar un agente dentro de una tarea y permisos recibidos. | Otorgar nuevos permisos. |
| Eventos y actividad | Registrar eventos verificables y entregar historial a usuarios. | Ser la fuente de datos privados completos. |
| Conectores | Integrar calendarios, búsqueda, almacenamiento u otros servicios externos. | Guardar credenciales sin protección. |
| Pagos | Calcular y registrar cobros autorizados. | Activarse antes de aprobación explícita. |

## 3. Relaciones principales

```mermaid
flowchart LR
    U["Aplicación del usuario"] --> O["Orquestación"]
    O --> I["Identidad"]
    O --> P["Permisos"]
    O --> R["Registro de agentes"]
    O --> E["Ejecución de agentes"]
    E --> C["Conectores"]
    O --> A["Eventos y actividad"]
    E --> A
    O --> G["Pagos"]
```

## 4. Flujo de una tarea

1. La aplicación crea una tarea en el servicio de Orquestación.
2. Orquestación valida la identidad del usuario y solicita permisos necesarios.
3. Consulta el Registro de agentes para encontrar capacidades adecuadas.
4. Envía subtareas a Ejecución de agentes mediante AIP.
5. Ejecución usa Conectores solo con permisos válidos.
6. Cada paso relevante se registra en Eventos y actividad.
7. Si hay costo, Pagos requiere una autorización separada antes de continuar.

## 5. Reglas de comunicación

- Los servicios se comunican con mensajes versionados y trazables.
- Cada solicitud lleva un identificador de tarea y de correlación.
- Permisos e identidad se validan antes de una acción protegida.
- Ningún servicio confía en otro solo por estar dentro de la misma red.
- Los servicios exponen solo los datos mínimos necesarios para su responsabilidad.

## 6. Datos que cada servicio posee

Cada servicio es dueño de sus propios datos. Otros componentes acceden a ellos mediante interfaces, no leyendo directamente sus bases de datos.

| Servicio | Datos propios principales |
| --- | --- |
| Identidad | Perfiles, credenciales y estados de verificación. |
| Permisos | Permisos, delegaciones, revocaciones y expiraciones. |
| Orquestación | Tareas, planes, estados y dependencias. |
| Registro de agentes | Perfiles, capacidades y disponibilidad de agentes. |
| Eventos | Eventos de auditoría y referencias a resultados. |

## 7. Implementación para el MVP

En el MVP, Identidad, Permisos, Orquestación y Eventos podrán vivir en un mismo backend modular. El Registro de agentes será interno y los conectores se limitarán a herramientas controladas.

Separar servicios será una decisión posterior, basada en carga, riesgo o necesidad de aislar datos sensibles.

## 8. Próximo documento

Base de Datos v0.1: entidades principales, relaciones y reglas de almacenamiento de información.
