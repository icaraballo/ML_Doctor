# La consultora

Un juego para aprender *machine learning*, inteligencia artificial y Power BI sin que parezca una clase. Tienes una consultora pequeña en una calle de negocios que van mal: la gente te para con líos pequeños, ganas **herramientas** y con ellas levantas cada negocio.

**v0.2** (30-12-2026): 126 lecciones y 26 clientes, en cinco calles. El repositorio se llama `ML_Doctor` porque empezó siendo un hospital de modelos, que se conserva en [`hospital/`](hospital/).

## Jugar

- **Descargarlo**: en la [última versión](https://github.com/icaraballo/ML_Doctor/releases/latest), bajar el archivo `.html` y abrirlo con doble clic. No hay que instalar nada.
- **Sin descargar nada**: [La consultora en Claude](https://claude.ai/artifact/LkxGuY6JgtQptiHEEWKTBG), con la cuenta de Iñigo.
- **Con el código en el ordenador**: abrir `index.html`.

La partida se guarda en el navegador donde se juega. Cada una de las tres formas lleva la suya. Sin internet también funciona, con otro tipo de letra.

## Cómo se juega

| En el juego | Qué es |
|---|---|
| **Chapuza** | Una persona con un lío pequeño. Lo arreglas tocando algo y ganas una herramienta |
| **Encargo** | Un negocio que va mal. Investigas, decides, lo pones en marcha y se ve qué le pasa. Tres intentos, de 3 a 1 estrellas |
| **Periódico y llamada** | Al día siguiente, lo que ha pasado en la calle y un repaso rápido de lo que ya sabes |
| **Oficina** | Crece con lo que ganas. También guarda qué se ha entendido y qué no, y puede abrirlo todo para probar |

Los resultados se calculan al momento con datos inventados. Unas pocas respuestas están escritas de antemano, y el juego lo dice.

## Construir y probar

Hace falta Node 22 o posterior.

```bash
npm install
npx playwright install chromium
npm run construir
npm test
```

| Orden | Qué hace | Tarda |
|---|---|---|
| `npm run construir` | Junta todo en `index.html`. **Ese archivo no se edita a mano** | 1 segundo |
| `npm run probar:lecciones` | Juega las 126 lecciones en un navegador, en tamaño móvil | 1 minuto |
| `npm run probar:partida` | Juega la partida entera, en móvil y en ordenador | 1 minuto y medio |
| `npm run probar:clientes` | Prueba los 26 clientes con todas las combinaciones de decisiones | 4 minutos |
| `npm test` | Las tres pruebas anteriores | 6 minutos |
| `npm run test:hospital` | Las 19 pruebas del juego anterior | 15 segundos |

## Qué hay en cada sitio

| Carpeta | Qué es |
|---|---|
| `app/` | El juego: calle, dinero, dibujos, controles, y los programas que construyen y prueban |
| `temario-ml/` · `temario-ia/` · `temario-bi/` | Las lecciones, una por archivo: 42 de *machine learning*, 44 de redes e IA y 40 de Power BI. Cada carpeta tiene su `INDICE.md` |
| `clientes/` | Los encargos, uno por archivo, con su `INDICE.md` y el formato de sus gráficos en `FORMATO.md` |
| `CONTRATO.md` | Cómo se escribe una lección o un cliente |
| `index.html` | El juego ya construido |
| `hospital/` | El prototipo anterior (v0.1), que se sigue pudiendo jugar |
