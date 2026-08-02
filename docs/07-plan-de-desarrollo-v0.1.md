# Plan de Desarrollo v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Convertir el MVP definido en etapas de construcción y validación.

## 1. Enfoque

Construiremos primero una experiencia completa pero limitada: una persona crea una tarea de software, un agente personal la planifica, dos agentes especializados colaboran y el usuario recibe un resultado con historial.

La prioridad es validar el flujo y la confianza del usuario, no crear una plataforma completa desde el inicio.

## 2. Arquitectura técnica inicial

| Capa | Responsabilidad |
| --- | --- |
| Aplicación web | Crear tareas, revisar planes, aprobar permisos y ver resultados. |
| API de NeuroNet | Gestionar usuarios, tareas, estados, permisos y actividad. |
| Orquestador | Ejecutar el plan y coordinar agentes mediante AIP. |
| Agentes | Personal, buscador y programador. |
| Base de datos | Guardar usuarios, tareas, mensajes, permisos y resultados. |
| Almacenamiento | Guardar archivos generados y evidencias de tareas. |

La elección exacta de lenguajes y proveedores se definirá al iniciar el prototipo, según presupuesto y experiencia del equipo.

## 3. Fases

### Fase 0 — Preparación

- Crear repositorio y estructura del proyecto.
- Definir el modelo de datos mínimo.
- Preparar entorno local y pruebas básicas.
- Convertir los documentos actuales en decisiones versionadas.

**Resultado:** un proyecto vacío pero listo para construir.

**Criterio de terminado:** documentos principales aprobados, repositorio creado, decisiones abiertas registradas y entorno local capaz de ejecutar la aplicación.

### Fase 1 — Flujo de tareas

- Crear, listar y ver una tarea.
- Registrar objetivo, estado y resultado.
- Mostrar una línea de tiempo simple de actividad.

**Resultado:** la interfaz permite gestionar una tarea de principio a fin, aunque aún no use IA.

**Criterio de terminado:** una tarea puede crearse, cambiar de estado y mostrar su historial sin modificar datos manualmente.

### Fase 2 — Agente personal

- Interpretar el objetivo del usuario.
- Generar un plan de tareas.
- Pedir aprobación antes de delegar.
- Guardar el plan y decisiones tomadas.

**Resultado:** el usuario puede conversar con un agente que propone un plan controlable.

**Criterio de terminado:** el usuario puede aprobar, rechazar o editar el plan antes de que se delegue trabajo.

### Fase 3 — AIP y agentes especializados

- Implementar `task.request`, `task.update`, `task.result` y `task.error`.
- Conectar el agente buscador y el programador.
- Mostrar los mensajes importantes en el historial.

**Resultado:** tres agentes colaboran en una misma tarea.

**Criterio de terminado:** una prueba completa emite mensajes AIP válidos y cada mensaje aparece como evento de la tarea.

### Fase 4 — Permisos y seguridad básica

- Emitir permisos temporales por tarea.
- Exigir confirmación para acciones relevantes.
- Registrar qué permiso usó cada agente.
- Permitir cancelar una tarea y revocar permisos.

**Resultado:** la colaboración es trazable y reversible dentro de los límites del MVP.

**Criterio de terminado:** un permiso vencido o revocado bloquea acciones nuevas y genera un evento de seguridad.

### Fase 5 — Prueba piloto

- Probar con 5 a 10 usuarios y tareas reales.
- Medir resultados, fallos y comprensión del flujo.
- Corregir problemas de experiencia y seguridad.

**Resultado:** evidencia para decidir si ampliar el producto o ajustar la hipótesis.

**Criterio de terminado:** se documentan resultados, problemas y decisiones de los usuarios piloto antes de ampliar el alcance.

## 3.1 Backlog inicial

| Orden | Entregable | Dependencia | Evidencia de terminado |
| --- | --- | --- | --- |
| 1 | Modelo de datos de tareas, planes y eventos | Base de Datos v0.1 | Crear y leer una tarea localmente. |
| 2 | API interna de tareas | Modelo de datos | La interfaz puede crear y consultar una tarea. |
| 3 | Historial de eventos | API de tareas | Cada cambio de estado queda visible. |
| 4 | Perfil de tres agentes internos | SDK y Marketplace | Los perfiles validan capacidades y AIP. |
| 5 | Orquestador básico | AIP y API | Delegar una subtarea al agente buscador. |
| 6 | Permisos por tarea | Identidad y Seguridad | Aprobar, expirar y revocar un permiso. |
| 7 | Resultado consolidado | Orquestador y eventos | El usuario recibe evidencia y resumen. |
| 8 | Prueba piloto | Todos los anteriores | Tareas reales de usuarios documentadas. |

## 4. Criterio para pasar de fase

No se avanza por calendario. Se avanza cuando el resultado de la fase funciona, está probado y no rompe los principios definidos en Foundation v0.1.

## 5. Riesgos principales

- Los resultados de agentes pueden ser incorrectos o incompletos.
- El sistema puede volverse demasiado complejo antes de aportar valor.
- Los usuarios pueden no entender qué se delegó.
- Integrar herramientas externas aumenta los riesgos de seguridad.

La respuesta inicial es mantener el alcance pequeño, mostrar siempre el plan y requerir aprobación humana.

## 5.1 Reglas para no perder el rumbo

- No añadir agentes nuevos antes de validar los tres del MVP.
- No habilitar pagos, mensajería externa o conectores sensibles en la primera prueba.
- No convertir módulos en microservicios por adelantado.
- No conectar una IA externa hasta que el flujo de tareas, permisos y eventos esté implementado y probado localmente.
- Cada cambio de alcance debe quedar documentado como una decisión.

## 6. Primera decisión de implementación

Antes de escribir código, debemos elegir el tipo de aplicación inicial: web, móvil o escritorio. La recomendación es una **aplicación web**, porque permite iterar y probar con usuarios más rápido.

## 7. Próximo paso

Definir el primer RFC: modelo de identidad y firma de permisos para AIP.
