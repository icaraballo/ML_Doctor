# AGENTS.md — ML Doctor

## Contexto y reglas
1. Lee las reglas globales en `../Vault_Proyectos/AGENTS.md`.
2. Lee la documentación del proyecto en `../Vault_Proyectos/ML_Doctor/` antes de empezar cualquier tarea. Empieza por `Tareas/MD-Instrucciones.md`, que es la que manda.
3. **La consultora** (`app/`, `temario-*/`, `clientes/`) es el juego actual. `hospital/` es el prototipo anterior: se conserva y no se toca.
4. `index.html` se genera con `npm run construir`; no se edita a mano. Tras cualquier cambio, se construye y se pasan las pruebas de lo que se haya tocado (tabla del `README.md`).
5. Una lección o un cliente nuevo sigue `CONTRATO.md` y `clientes/FORMATO.md`, y se apunta en el `INDICE.md` de su carpeta. **Los ids no se cambian**: los usa la partida guardada.
6. Los números del juego se calculan. Si algo va escrito de antemano, el juego lo dice y se apunta en `INDICE.md`.
7. Los apuntes de Iñigo están en `../Vault_Proyectos/ML_Doctor/Docs/`. Llevan capturas de cursos ajenos: no se copian a este repositorio.

## Flujo de trabajo con Git
1. Al retomar una sesión ya existente, ejecuta `git pull` tanto en este repositorio como en `../Vault_Proyectos` antes de editar nada.
2. Si implementas cambios relevantes de arquitectura, decisiones o avances, actualiza la documentación correspondiente en `../Vault_Proyectos/ML_Doctor/`.
3. Al finalizar, resume los cambios realizados en los repositorios modificados y pide confirmación antes de hacer `commit` y `push` (nunca hagas `push` sin confirmación explícita).
