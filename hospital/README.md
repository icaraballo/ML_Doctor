# El hospital de modelos (v0.1)

El primer prototipo del proyecto, del 29-12-2026: llega un modelo que falla, pagas pruebas con monedas, firmas un diagnóstico y la red neuronal se reentrena delante de ti. Un solo caso jugable. El 30-12-2026 Iñigo decidió pasar a [la consultora](../README.md), y esto se conserva tal como estaba.

## Jugar

Necesita un servidor local, porque con doble clic el navegador no carga los módulos. Desde la raíz del repositorio:

```bash
npm run serve
```

Y abrir http://localhost:8770/hospital/. En Windows, si `python3` no existe: `py -m http.server 8770`.

| Añadido a la dirección | Qué hace |
|---|---|
| `?paciente=varianza-523` | Trae siempre al mismo paciente (`varianza` o `desajuste`, y una semilla de `js/pacientes.js`) |
| `?medir=1` | Al terminar enseña cuánto tardó el cálculo |

## Reglas del caso

- Tres monedas. Las pruebas cuestan 1; los tratamientos, 1 o 2.
- Alta si el fallo en *dev* baja al 10 % o menos.
- Con los fallos de *train* y *dev* no se distingue la varianza del *data mismatch*: hay que pagar la prueba *train-dev*.
- Los números salen de entrenar y medir la red. Si se toca la red, los datos o un tratamiento, hay que volver a elegir pacientes con `tools/elegir-pacientes.mjs`.

## Pruebas

`npm run test:hospital`, desde la raíz: 19 pruebas, unos 15 segundos.

## Qué hay en cada sitio

| Carpeta | Qué es |
|---|---|
| `js/` · `css/` · `index.html` | El juego |
| `js/pacientes.js` · `tools/` | Los 53 pacientes y cómo se eligen |
| `tests/` | Las pruebas |
| `maquetas/` | Las dos propuestas de pantalla; se eligió la A |
| `simulaciones/` | Cálculos previos: `rover.js` y `casos.js` |
