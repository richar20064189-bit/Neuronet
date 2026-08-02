# RFC 0005 — Pagos, costos y autorización económica

**Estado:** Propuesta  
**Proyecto:** NeuroNet / AIP  
**Fecha:** 2026-08-02

## Resumen

Este RFC define cómo un agente informa costos y solicita una autorización económica. Ningún agente puede cobrar, reservar, comprar o comprometer fondos sin una aprobación explícita del usuario.

## Principios

- El usuario conoce el costo antes de aprobarlo.
- Una autorización económica es específica, limitada y revocable hasta la ejecución.
- Un presupuesto no es un cargo; una propuesta no es una compra.
- Los agentes nunca almacenan datos de pago sin un conector autorizado.

## Estados económicos

| Estado | Significado |
| --- | --- |
| `estimate` | Costo aproximado, no vinculante. |
| `quote` | Oferta concreta con vigencia y condiciones. |
| `approval_requested` | El sistema espera autorización del usuario. |
| `approved` | Existe autorización dentro de un límite. |
| `executed` | El conector confirmó la operación. |
| `failed` | La operación no se completó. |
| `cancelled` | Se anuló antes de ejecutarse. |

## Autorización económica

Una autorización debe contener moneda, monto máximo, proveedor, propósito, vigencia y acción permitida. Ejemplo: autorizar una reserva de hotel con un máximo de US$300, válida por 30 minutos.

La autorización no permite otros cargos, proveedores ni montos. Si cambia un elemento material, se solicita una nueva aprobación.

## Flujo

1. Un agente entrega una estimación o cotización.
2. El agente personal presenta costo, condiciones y alternativa relevante.
3. El usuario aprueba o rechaza.
4. El conector de pago valida la autorización antes de ejecutar.
5. El resultado y comprobante se registran como eventos.

## MVP

El MVP no ejecuta pagos. Solo puede mostrar estimaciones o costos fijos simulados. La autorización económica se diseña ahora para no romper el protocolo cuando se agreguen pagos reales.

## No objetivos

- Custodia de dinero.
- Créditos, préstamos o inversiones.
- Resolución legal de disputas.
- Conversión automática entre monedas.

## Decisiones abiertas

- Proveedor de pagos y modelo de reembolsos.
- Impuestos, facturación y obligaciones por país.
- Límites de riesgo y verificación reforzada.

## Siguiente RFC

RFC 0006 — Firma de mensajes y autenticación entre agentes.
