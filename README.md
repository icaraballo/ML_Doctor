# ML Doctor

Un hospital de modelos. Llega un modelo de *machine learning* que falla, pagas pruebas con monedas, firmas un diagnóstico y aplicas un tratamiento: **la red neuronal se reentrena delante de ti** y se ve si se ha curado.

Prototipo **v0.1**: un solo caso jugable. «ML Doctor» es un nombre provisional y el dibujo, también.

## El caso 1: «Clava el examen y suspende en la calle»

Un detector de perros y gatos acierta con las fotos que estudió y falla con las de la calle. Puede ser **varianza** (se las sabe de memoria) o ***data mismatch*** (estudió unas fotos y le examinan de otras). Con los fallos de *train* y *dev* no se distinguen: hay que pagar la prueba *train-dev*.

- Tres monedas. Las pruebas cuestan 1; los tratamientos, 1 o 2.
- Alta si el fallo en *dev* baja al 10 % o menos.
- Curarlo por suerte da el alta, pero el juego lo dice.
- Ningún número está escrito a mano: salen todos de entrenar y medir la red.

## Jugar

Sin dependencias ni compilación. Hace falta un servidor local, porque con doble clic en `index.html` el navegador no carga los módulos:

```bash
npm run serve
```

Y abrir http://localhost:8770. En Windows, si `python3` no existe: `py -m http.server 8770`.

| Añadido a la dirección | Qué hace |
|---|---|
| `?paciente=varianza-523` | Trae siempre al mismo paciente (`varianza` o `desajuste`, y una semilla de `js/pacientes.js`) |
| `?medir=1` | Al terminar enseña cuánto tardó el cálculo |

## Pruebas

```bash
npm test
```

Son 19 y tardan unos 15 segundos: entrenan a los 53 pacientes con los cuatro tratamientos y comprueban que los correctos curan y los equivocados no. Probado con Node 22.22.2.

## Qué hay en cada sitio

| Carpeta | Qué es |
|---|---|
| `js/red.js` | La red neuronal, sin librerías |
| `js/caso.js` | Pacientes, pruebas y tratamientos del caso 1 |
| `js/partida.js` | Las reglas: monedas, diagnóstico, alta y derrota |
| `js/app.js` · `js/textos.js` · `css/` | La pantalla y lo que se lee |
| `js/pacientes.js` · `tools/` | Los 53 pacientes y cómo se eligen |
| `tests/` | Las pruebas |
| `maquetas/` | Las dos propuestas de pantalla; se eligió la A |
| `simulaciones/` | Cálculos previos: `rover.js` (caso 2) y `casos.js` (primera versión del caso 1, ya sustituida) |
