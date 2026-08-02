# Seguridad v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir las amenazas iniciales, controles mínimos y principios de respuesta ante incidentes para NeuroNet.

## 1. Principio de seguridad

NeuroNet coordina agentes que pueden acceder a información y actuar en nombre de personas. Por ello, cualquier componente debe asumir que una solicitud puede ser errónea, maliciosa o estar fuera de contexto hasta que identidad, permisos y alcance hayan sido verificados.

La seguridad no busca impedir la colaboración. Busca hacerla segura, limitada y recuperable.

## 2. Activos que debemos proteger

| Activo | Riesgo si falla |
| --- | --- |
| Identidad de personas y agentes | Suplantación y acciones en nombre de otra entidad. |
| Permisos | Acceso excesivo a datos o acciones no autorizadas. |
| Datos privados | Exposición, pérdida o uso fuera de propósito. |
| Resultados de agentes | Información falsa, manipulada o incompleta. |
| Registro de actividad | Imposibilidad de explicar o investigar una acción. |
| Conectores externos | Uso indebido de cuentas, credenciales o servicios. |

## 3. Amenazas iniciales

### Suplantación de identidad

Una persona o agente malicioso intenta hacerse pasar por otro para recibir datos o permisos.

**Control inicial:** credenciales protegidas, identidad verificable, sesiones limitadas y validación de cada solicitud relevante.

### Escalada de permisos

Un agente intenta usar un permiso para acciones o datos que no fueron autorizados.

**Control inicial:** permisos específicos, temporales, revocables y con delegación limitada.

### Instrucciones maliciosas o engañosas

Un agente recibe contenido que intenta cambiar su objetivo, revelar datos o ejecutar acciones fuera del plan.

**Control inicial:** separar contenido recibido de instrucciones de sistema, validar acciones contra el permiso y pedir aprobación humana ante cambios de alcance.

### Fuga de datos

Información privada llega a un agente, proveedor o servicio que no la necesita.

**Control inicial:** minimización de datos, clasificación de sensibilidad, cifrado y registro de cada acceso relevante.

### Resultados incorrectos o manipulados

Un agente entrega un resultado inventado, incompleto o alterado por una fuente no confiable.

**Control inicial:** declarar limitaciones, adjuntar fuentes o evidencia cuando sea posible y diferenciar hallazgos de acciones confirmadas.

### Uso abusivo de conectores

Un agente usa una integración externa para realizar acciones no esperadas.

**Control inicial:** credenciales por alcance, límites de operación, confirmación antes de acciones irreversibles y revocación inmediata.

## 4. Controles mínimos del MVP

1. Autenticación de usuarios y agentes antes de una acción protegida.
2. Permisos limitados por tarea, con expiración automática.
3. Aprobación explícita para pagos, mensajes externos, contratos y datos sensibles.
4. Cifrado de información sensible en tránsito y almacenamiento.
5. Registro de eventos de tareas, permisos y resultados.
6. Separación entre ambientes de desarrollo, prueba y producción.
7. Manejo seguro de secretos: nunca guardarlos en código ni mostrarlos en registros.
8. Límite de tasa y validación de entrada en las interfaces públicas.

## 5. Privacidad por diseño

- Cada agente recibe solo los datos estrictamente necesarios.
- Los datos se usan solo para el propósito aprobado.
- Las tareas deben tener políticas de retención claras.
- El usuario puede revisar permisos, actividad y datos almacenados sobre él.
- Los datos sensibles no se incluyen en mensajes, URLs o registros de diagnóstico sin protección.

## 6. Respuesta ante incidentes

Cuando se detecte una acción sospechosa o un posible acceso indebido:

1. Detener o limitar las tareas afectadas.
2. Revocar permisos y credenciales relacionadas cuando sea necesario.
3. Preservar los eventos relevantes para investigación.
4. Evaluar qué datos o acciones fueron afectados.
5. Informar a las personas y organizaciones afectadas según la gravedad y obligaciones aplicables.
6. Corregir la causa y documentar el aprendizaje antes de reactivar el flujo.

## 7. Lo que queda fuera de v0.1

- Certificaciones formales de seguridad.
- Gestión distribuida de claves y firmas avanzadas.
- Detección automática de fraude a gran escala.
- Cumplimiento completo de regulaciones de todos los países.

Estas áreas se diseñarán cuando el MVP valide el caso de uso y se conozcan las jurisdicciones y datos específicos involucrados.

## 8. Criterio de lanzamiento

Una función no debe llegar a usuarios si no puede responder claramente: qué datos usa, qué permisos necesita, qué riesgo crea, cómo se revoca y cómo se investiga un fallo.

## 9. Próximo documento

Revisión de Identidad y Permisos v0.1: alinear el documento existente con estas reglas de seguridad y fijar las decisiones pendientes de autenticación y firma.
