# RFC 0006 — Firma de mensajes y autenticación entre agentes

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC añade autenticación de mensaje a AIP: el receptor debe comprobar que el emisor autorizado creó el mensaje y que su contenido no fue alterado.

## Propuesta

Cada agente u organización dispone de una clave de firma asociada a su identidad. Un mensaje AIP incluye una referencia de clave, una marca de tiempo y una firma sobre los campos relevantes del sobre y `payload`.

El receptor obtiene la clave pública desde el registro de identidad, valida la firma, verifica que la clave no esté suspendida y rechaza mensajes expirados o repetidos.

## Reglas

- La firma no reemplaza la validación del token de permiso.
- La clave privada nunca se transmite ni se registra.
- Un cambio de contenido invalida la firma.
- `message_id` y marca de tiempo reducen repeticiones maliciosas.
- Una clave comprometida se suspende y todos los mensajes futuros se rechazan.

## MVP

El MVP puede usar autenticación entre servicios internos mientras se define el algoritmo y formato interoperable. Las interfaces deben conservar los campos de firma para no romper compatibilidad.

## Decisiones abiertas

- Algoritmo y codificación de firma.
- Rotación, revocación y publicación de claves.
- Ventana temporal aceptable para mensajes.

## Siguiente RFC

RFC 0007 — Transporte, reintentos y entrega AIP.
