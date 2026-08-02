# RFC 0007 — Transporte, reintentos y entrega AIP

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC define expectativas de entrega de mensajes AIP sin imponer un único transporte. AIP puede viajar inicialmente sobre HTTPS; otros medios pueden añadirse si conservan autenticación, idempotencia y trazabilidad.

## Propuesta

La entrega base es una solicitud HTTPS autenticada al endpoint del agente. El emisor espera una confirmación técnica de recepción, pero no supone que la tarea terminó. El resultado llega mediante mensajes AIP posteriores o una consulta de estado.

## Reintentos

- Un reintento reutiliza el mismo `message_id`.
- El receptor trata mensajes repetidos como idempotentes.
- Los reintentos usan espera progresiva y un límite definido por tarea.
- Después del límite, el emisor marca la subtarea como bloqueada y notifica al usuario u orquestador.

## Errores

Errores de autenticación, permiso o formato no se reintentan automáticamente. Fallos temporales de red o disponibilidad pueden reintentarse si no existe una cancelación o expiración del permiso.

## MVP

El MVP usa comunicación interna simple con registro de eventos. No requiere colas distribuidas, pero sí conserva `message_id`, estados y manejo de duplicados.

## Decisiones abiertas

- Tiempos de espera por tipo de tarea.
- Uso de webhooks, colas o streaming para tareas largas.
- Límites de tamaño y archivos adjuntos.

## Siguiente RFC

RFC 0008 — Versionado y negociación de compatibilidad AIP.
