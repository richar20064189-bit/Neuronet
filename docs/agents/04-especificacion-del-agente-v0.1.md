# Especificación del Agente v0.1

**Proyecto:** NeuroNet  
**Estado:** Borrador inicial  
**Objetivo:** Definir los requisitos mínimos para que un agente pueda operar dentro de NeuroNet.

## 1. Definición

Un agente es un software capaz de recibir una tarea, analizarla, usar herramientas autorizadas y devolver un resultado mediante AIP. Puede estar impulsado por IA, reglas o una combinación de ambas.

Un agente no actúa por cuenta propia: trabaja dentro de un objetivo, permisos y límites definidos.

## 2. Perfil público

Todo agente debe publicar un perfil legible por personas y sistemas:

```json
{
  "agent_id": "agent:search:travel",
  "name": "Travel Search Agent",
  "provider": "Example Labs",
  "version": "0.1",
  "capabilities": ["search", "compare", "summarize"],
  "required_permissions": ["internet.search"],
  "pricing": "free | fixed | usage_based",
  "aip_endpoint": "https://example.com/aip"
}
```

## 3. Capacidades

Cada agente debe declarar con precisión qué puede hacer. Algunos ejemplos:

- Buscar y comparar información.
- Redactar documentos o código.
- Analizar archivos autorizados.
- Consultar un servicio conectado.
- Crear una propuesta o un borrador.

No puede afirmar capacidades que no pueda ejecutar de forma confiable.

## 4. Reglas de operación

Un agente debe:

1. Aceptar únicamente tareas dentro de sus capacidades declaradas.
2. Informar si necesita datos, permisos o aprobación adicional.
3. Mantener al solicitante informado ante bloqueos o cambios importantes.
4. Entregar resultados con fuentes, archivos o evidencia cuando sea posible.
5. Respetar la cancelación o revocación de permisos.

## 5. Límites y seguridad

Un agente no debe:

- Ejecutar pagos, contratos o acciones irreversibles sin aprobación explícita.
- Solicitar más datos o permisos de los necesarios.
- Presentar una suposición como un resultado confirmado.
- Compartir datos privados con otros agentes sin autorización.
- Ocultar errores, costos o limitaciones relevantes.

## 6. Memoria y datos

La memoria del agente se divide en tres niveles:

| Nivel | Descripción |
| --- | --- |
| Tarea | Datos necesarios solo mientras una tarea está activa. |
| Usuario | Preferencias guardadas con autorización del usuario. |
| Sistema | Configuración técnica y conocimiento público del agente. |

El usuario debe poder revisar y eliminar su memoria guardada.

## 7. Resultado de una tarea

Un resultado debe incluir, como mínimo:

- Estado: completada, incompleta, bloqueada o cancelada.
- Resumen claro para la persona.
- Resultado estructurado, enlace o archivo si aplica.
- Datos usados y permisos consumidos, cuando sea relevante.
- Limitaciones o pasos que requieren aprobación humana.

## 8. Tipos de agente para el MVP

### Agente personal

Interpreta la intención del usuario, organiza tareas y solicita aprobaciones.

### Agente buscador

Encuentra, compara y resume información de fuentes autorizadas.

### Agente programador

Diseña, crea o modifica software dentro de un repositorio y alcance definidos.

## 9. Criterio de aceptación

Un agente podrá entrar al MVP cuando tenga identidad válida, perfil de capacidades, soporte de AIP v0.1, permisos limitados y registro de actividad básico.

## 10. Próximo documento

Marketplace v0.1: cómo se publica, descubre y evalúa un agente dentro de NeuroNet.
