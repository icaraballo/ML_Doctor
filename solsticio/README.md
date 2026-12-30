# SOLSTICIO · Archipiélago de Datos

Juego original de simulación interactiva en el navegador para aprender y dominar todo el temario de **Power BI**, **Machine Learning clásico** y **Deep Learning / IA moderna** (**126 conceptos + 9 Expediciones de Crisis**).

Funciona abriendo directamente **`index.html` con doble clic (`file://`)**, sin servidor, sin instalación y sin dependencias externas.

## Qué encontrarás dentro
- **3 Islas / 21 Sectores / 126 Instrumentos interactivos**:
  - **Puerto Tabular (Power BI · 40 instrumentos)**: Power Query, esquema de estrella, relaciones, `CALCULATE`, `KEEPFILTERS`, `RANKX`, transición de contexto, inteligencia de tiempo (`TOTALQTD` = trimestre), anomalías, paradoja de Simpson, modos de conexión, plegado, RLS y analizador de rendimiento.
  - **Observatorio de Campo (Machine Learning · 42 instrumentos)**: gradiente, normalización, regresión polinómica, Lasso/Ridge, fuga de datos (*data leakage*), validación cruzada, logística, umbral, ROC/AUC, clases desequilibradas, calibración, árboles, Random Forest, XGBoost (gradientes/residuos), k-NN, Naive Bayes, SVM, K-Means, DBSCAN, PCA, anomalías, series temporales, deriva, explicabilidad, equidad y causalidad A/B.
  - **Cúpula Neural (Deep Learning, Visión, RL e IA Moderna · 44 instrumentos)**: redes neuronales reales, backpropagation, normalización y atajos ResNet, optimizadores (SGD/Momentum/RMSprop/Adam/AdamW), warmup+coseno, dropout, *data mismatch*, convolución, IoU/NMS, segmentación, siamesas, transferencia de estilo, RNN/GRU/LSTM, embeddings, beam search, BLEU, atención Q·K·V, Transformers, recomendadores, bandidos, Q-learning, *reward hacking*, tokens/BPE, temperatura/top-k/top-p, RLHF/DPO, alucinaciones, RAG híbrido (BM25 + coseno), agentes/MCP, cuantización/LoRA/MoE, evaluación, difusión e inyección de instrucciones (OWASP 2026 + Ley Europea de IA).
- **9 Expediciones de Crisis**: emergencias multi-etapa con presupuesto de maniobras donde se cruzan disciplinas.
- **Códice buscable** con los 126 conceptos (se desbloquean al calibrar, o al activar el **Modo explorador**) + pestaña **Mitos desmentidos** (las 15 correcciones clave de `MD-Apuntes.md §3`).
- **Transparencia de simulación**: badge visible cuando los textos de ejemplo, fiabilidades o tiempos orientativos están precalibrados en el navegador.
- **Guardado automático** en `localStorage` (`solsticio_save_v1`) con exportar/importar JSON, tema **Día / Noche**, y **Modo explorador** para abrir los 126 instrumentos libremente.

## Estructura del código fuente
```text
ml-game-v2/
├── index.html                  # Entregable único autocontenido (generado)
├── package.json
├── scripts/
│   ├── build.mjs               # Empaquetador esbuild → index.html único
│   ├── verify-logic.mjs        # Suite lógica, determinismo, 126 IDs y rigor
│   └── verify-browser.py       # QA real en Chromium (escritorio 1280×800 y móvil 360×800)
└── src/
    ├── template.html
    ├── engine/                 # Azar con semilla, estado y 3 motores reales
    │   ├── rng.js
    │   ├── state.js
    │   ├── math-ml.js          # 36 funciones ML reales
    │   ├── math-ia.js          # 37 funciones DL / IA / RL / RAG reales
    │   └── math-bi.js          # 29 funciones tabulares y DAX reales
    ├── styles/                 # Cartografía Solarpunk día y noche
    ├── content/                # 126 misiones (ml/, ia/, bi/) + 9 crisis + CONTRACT.md
    └── ui/
        ├── app.js
        ├── portraits.js        # Tripulación SVG y mapa del archipiélago
        ├── charts.js           # SVG/Canvas responsive
        ├── views/              # Mapa, isla, misión, códice, crisis
        └── consoles/           # 11 consolas interactivas + MODES.md
```

## Comandos
```bash
npm run build         # Regenera index.html autocontenido
npm test              # Verifica los 126 instrumentos, 9 crisis y reglas de rigor
npm run test:browser  # Pruebas reales en Chromium (1280×800 y 360×800)
```
