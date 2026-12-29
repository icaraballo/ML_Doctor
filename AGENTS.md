# AGENTS.md — ML Doctor

## Contexto y reglas
1. Lee las reglas globales en `../Vault_Proyectos/AGENTS.md`.
2. Lee la documentación del proyecto en `../Vault_Proyectos/ML_Doctor/` antes de empezar cualquier tarea. Empieza por `Tareas/MD-Instrucciones.md`, que es la que manda.
3. Los números del juego salen de entrenar la red. No se escribe ninguno a mano.
4. Si se toca la red, los datos o un tratamiento, hay que volver a elegir pacientes con `tools/elegir-pacientes.mjs` y pasar `npm test`.
5. Los apuntes de Iñigo están en `../Vault_Proyectos/ML_Doctor/Docs/`. Llevan capturas de cursos ajenos: no se copian a este repositorio.

## Flujo de trabajo con Git
1. Al retomar una sesión ya existente, ejecuta `git pull` tanto en este repositorio como en `../Vault_Proyectos` antes de editar nada.
2. Si implementas cambios relevantes de arquitectura, decisiones o avances, actualiza la documentación correspondiente en `../Vault_Proyectos/ML_Doctor/`.
3. Al finalizar, resume los cambios realizados en los repositorios modificados y pide confirmación antes de hacer `commit` y `push` (nunca hagas `push` sin confirmación explícita).
