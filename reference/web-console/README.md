# NeuroNet Web MVP

Prototipo local de la experiencia inicial de NeuroNet. Permite crear una tarea, solicitar un plan al servicio local del agente personal y simular la actividad de los tres agentes del MVP.

## Ejecutar localmente

Desde esta carpeta, ejecuta:

```bash
node server.mjs
```

Luego abre `http://localhost:8000` en el navegador.

## Alcance actual

La interfaz usa un servicio local sin dependencias. Guarda tareas, planes, permisos, eventos, mensajes AIP y resultados en `data/neuronet.json`. El flujo actual permite aprobar un plan, autorizar investigación pública, cancelar una tarea y revocar permisos. Solo usa los tres agentes internos declarados y compatibles con `aip/0.1`. Los resultados siguen siendo simulados: todavía no usa IA ni integraciones externas.
