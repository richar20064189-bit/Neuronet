# NeuroNet

Proyecto para diseñar una infraestructura abierta de colaboración entre personas, agentes de IA y servicios digitales.

## Auditoría arquitectónica

La auditoría completa, decisiones críticas y roadmap de infraestructura están en [MASTER ROADMAP](MASTER-ROADMAP.md).

La estructura futura del repositorio, sus límites, responsables y reglas de creación están en [Repository Blueprint](Repository%20Blueprint.md).

## Estructura

- `docs/foundation/` — propósito, visión, principios y estrategia inicial.
- `docs/architecture/` — arquitectura general y componentes.
- `docs/protocol/` — AIP, identidad, seguridad y permisos.
- `docs/agents/` — especificación de agentes.
- `docs/marketplace/` — publicación, confianza y pagos.
- `docs/business/` — modelo de negocio y adopción.
- `rfc/` — decisiones y propuestas técnicas.

## Documentos actuales

- Fundación: [Foundation](docs/foundation/01-foundation-v0.1.md), [Visión](docs/foundation/02-vision-v0.1.md), [Filosofía](docs/foundation/03-filosofia-v0.1.md), [Objetivos](docs/foundation/04-objetivos-v0.1.md)
- Arquitectura: [Arquitectura General](docs/architecture/02-arquitectura-general-v0.1.md), [Microservicios](docs/architecture/03-microservicios-v0.1.md), [Base de Datos](docs/architecture/04-base-de-datos-v0.1.md), [Eventos](docs/architecture/05-eventos-v0.1.md)
- Protocolo: [AIP](docs/protocol/03-aip-v0.1.md), [Identidad y Permisos](docs/protocol/04-identidad-y-permisos-v0.1.md), [Seguridad](docs/protocol/05-seguridad-v0.1.md), [Privacidad y Cumplimiento](docs/protocol/06-privacidad-y-cumplimiento-v0.1.md)
- Plataforma: [Marketplace](docs/marketplace/05-marketplace-v0.1.md), [SDK](docs/platform/06-sdk-v0.1.md), [API](docs/platform/07-api-v0.1.md)
- Negocio y operación: [Modelo de Negocio](docs/business/08-modelo-de-negocio-v0.1.md), [Adopción y Lanzamiento](docs/business/11-adopcion-y-lanzamiento-v0.1.md), [Gobernanza](docs/governance/09-gobernanza-v0.1.md), [Escalamiento](docs/scaling/10-escalamiento-v0.1.md)
- MVP: [MVP v0.1](docs/06-mvp-v0.1.md), [Plan de Desarrollo](docs/07-plan-de-desarrollo-v0.1.md)
- RFC: [0001](rfc/0001-identidad-y-firma-de-permisos.md), [0002](rfc/0002-mensajes-aip-y-ciclo-de-vida.md), [0003](rfc/0003-descubrimiento-y-capacidades.md), [0004](rfc/0004-evidencia-resultados-y-reputacion.md), [0005](rfc/0005-pagos-costos-y-autorizacion-economica.md), [0006](rfc/0006-firma-de-mensajes-y-autenticacion.md), [0007](rfc/0007-transporte-reintentos-y-entrega.md), [0008](rfc/0008-versionado-y-compatibilidad-aip.md)

## AI Copilot de la consola

La consola puede convertir una instrucción en un borrador de workflow mediante proveedores de IA cloud. La integración es neutral respecto al proveedor y admite OpenRouter, Groq, Cerebras, Gemini, Mistral y GitHub Models. No instala modelos de IA en la computadora.

Ejecuta `npm start`, abre `http://localhost:3000`, configura una clave en **Settings** y crea la propuesta desde **Workflows**. En macOS, las claves introducidas en la interfaz se protegen en el Llavero del sistema y permanecen disponibles después de reiniciar NeuroNet; nunca se escriben en el navegador, repositorio, workflows, historial ni evidencia. En otros sistemas permanecen solamente en memoria. También pueden proporcionarse al iniciar el servidor mediante `OPENROUTER_API_KEY`, `GROQ_API_KEY`, `CEREBRAS_API_KEY`, `GEMINI_API_KEY`, `MISTRAL_API_KEY` o `GITHUB_MODELS_TOKEN`.

La IA solo propone pasos respaldados por ejecutores locales reales. Puede leer páginas públicas, reproducir el video HTML principal de una página pública mediante el operador visual aislado, crear un documento local y construir planes cortos de Computer Control para Microsoft Word, TextEdit, Google Chrome o Safari. Para esas capacidades seguras, puede nombrar un agente especializado y NeuroNet lo aprovisiona automáticamente sobre el ejecutor correspondiente. Si una solicitud necesita una capacidad no instalada, la consola la rechaza explícitamente en lugar de crear un agente o workflow que finja haberla ejecutado. Todo borrador debe superar una ejecución de prueba y recibir aprobación humana antes de activarse o programarse.

## Computer Control para macOS

Computer Control v0.1 sigue el ciclo `observar → planificar → aprobar → actuar → verificar`. Admite únicamente acciones tipadas (`open_app`, `open_url`, `type_text`, `click`, `wait` y `capture`), aplica una lista explícita de aplicaciones permitidas y registra el progreso dentro del historial AIP del workflow. Abrir aplicaciones o páginas, escribir y hacer clic requieren una aprobación nueva en cada ejecución. Las capturas se guardan solo en `reference/automation/data/computer-observations/`, no se versionan y no se envían automáticamente a ningún proveedor de IA.

Para habilitarlo, ejecuta `npm start`, abre **Settings → Computer Control** y comprueba los permisos. macOS puede requerir activar NeuroNet/Codex en **Ajustes del Sistema → Privacidad y seguridad → Accesibilidad** para escribir o hacer clic, y en **Grabación de pantalla** para capturas locales. Reinicia el servidor después de cambiar esos permisos.

El controlador no ofrece una terminal remota ni ejecución arbitraria: bloquea Terminal, ajustes de seguridad, secretos, credenciales, compras y acciones fuera de la lista permitida. Las tareas más amplias deben incorporarse como nuevas capacidades tipadas y probadas; no se presentan como completadas si no existe un ejecutor real.

## Siguiente fase

Preparar el piloto: convertir los documentos aprobados en una lista de pruebas, escenarios de extremo a extremo y entrevistas con usuarios.
