# NeuroNet Console

Consola local de referencia para observar AIP Core, ejecutar workflows y enseñar tareas web mediante demostración.

## Ejecutar

Desde la raíz del repositorio:

```bash
npm install
npm start
```

Luego abre `http://localhost:3000/#workflows`.

## Enseñar una tarea web

1. En **Task Learning Engine**, indica el nombre, la página HTTPS inicial y la hora.
2. Pulsa **Start Teaching**. NeuroNet abrirá una ventana de Chrome aislada.
3. Realiza la tarea una vez usando clics, campos, listas y casillas.
4. Regresa a la Console y pulsa **Finish & Create Draft**.
5. Ejecuta **Test Draft**, revisa el resultado y aprueba el workflow.

El workflow se ejecuta mediante el agente local `browser-operator` y genera mensajes AIP reales, timeline, resultado y evidencia persistida.

## Límites de seguridad

- Solo se permiten destinos HTTPS públicos; localhost se habilita únicamente en pruebas.
- Los valores de contraseñas, tokens, credenciales, secretos y claves API no se guardan.
- CAPTCHA y MFA requieren intervención humana.
- Comprar, pagar, enviar, publicar, confirmar o eliminar se marca para confirmación explícita en cada ejecución.
- Los workflows con acciones que requieren confirmación permanecen manuales y no se programan silenciosamente.
- Los sitios que bloqueen automatización no se fuerzan ni se evaden.

Esta implementación aprende acciones DOM verificables. El control general de aplicaciones de macOS pertenece a un futuro ejecutor de escritorio que podrá reutilizar `browser-plan/0.1` y los contratos AIP sin mezclarse con AIP Core.
