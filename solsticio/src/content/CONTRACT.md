# Contrato de Módulos — SOLSTICIO · Archipiélago de Datos

## 1. Contrato de Misión
Cada misión en `src/content/{ml,ia,bi}/*.js` exporta un array de objetos con esta estructura:

```js
{
  id: 'ml-gradiente',            // ID canónico exacto del temario (NO cambiar)
  islandId: 'ml',                // 'ml' | 'ia' | 'bi'
  sectorId: 'ml-1',              // Sector según islands.js
  crew: 'taro',                  // 'vera' | 'nilo' | 'taro' | 'alba' | 'kael'
  title: 'La caldera a tientas', // Título diegético corto
  console: 'regression-lab',     // Uno de los 11 IDs de consola
  difficulty: 1,                 // 1 | 2 | 3 | 4
  seed: 1031,                    // Entero reproducible
  transparentSim: false,         // true solo si respuestas LLM/RAG/notas van precalibradas
  transparentNote: '',           // Explicación honesta si transparentSim === true
  alert: '...',                  // Situación/síntoma de SOLSTICIO (2-3 frases, sin tono de clase ni spoilers técnicos)
  objective: '...',              // Meta medible en la simulación (1 frase clara)
  defaults: { ... },             // Estado inicial de los controles (DEBE fallar evaluate)
  solution: { ... },             // Estado válido de referencia (DEBE pasar evaluate, usado por verify-logic.mjs)
  config: { ... },               // Configuración específica del modo de consola
  codex: {
    term: 'Descenso del gradiente',
    tagline: 'Bajar la montaña dando pasos proporcionales a la pendiente.',
    explanation: '...',          // Explicación clara y rigurosa (2-4 frases)
    formulaOrRule: 'w ← w − α · ∂J/∂w',
    remember: '...',             // Regla práctica para no olvidarlo
    moreTerms: ['...'],          // Términos secundarios relacionados ("Más en el códice")
    sourceTag: 'A',              // 'A' (apuntes) | 'N' (teoría añadida) | 'A+N'
  }
}
```

## 2. Contrato de Consola (`src/ui/consoles/*.js`)
Cada consola exporta un objeto por defecto o nombrado con:
```js
{
  id: 'regression-lab',
  label: 'Laboratorio de Regresión',
  getDefaults(mission) { ... },  // Devuelve clone de mission.defaults o defaults base
  evaluate(mission, state) {
    // Cálculo 100% determinista con mulberry32(mission.seed)
    return {
      passed: Boolean,
      score: 0..100,
      metrics: [{ label: '...', value: '...', good: true|false|null }],
      feedback: '...',           // Diagnóstico causal con los números REALES que salieron
      hint: '...',               // Pista breve si !passed
      data: { ... },             // Datos calculados para renderizar gráficos
    };
  },
  render(container, mission, state, evalResult, onChange) {
    // Dibuja controles táctiles (>=40px) + visualizaciones SVG/Canvas usando evalResult.data
    // Llama onChange(nextPartialState) al tocar un control (re-evalúa en vivo)
  }
}
```

## 3. Las 11 Consolas y sus IDs exactos
1. `regression-lab` — Regresión, gradiente, escala, polinómica, Lasso/L2, curvas de aprendizaje, series temporales, deriva
2. `classifier-2d` — Fronteras 2D, logística, multiclase, árboles, Random Forest, Boosting, k-NN, Naive Bayes, SVM, K-Means, DBSCAN, PCA, anomalías
3. `threshold-metrics` — Matriz de confusión, precisión/recall/F1, umbral, ROC/AUC, clases desequilibradas, calibración, MAE/RMSE/R², equidad, permutación/SHAP, causa/A-B
4. `data-forge` — Limpieza, tipos, índices, vectorización, codificaciones, reparto train/dev/test, fuga de datos, validación cruzada, hiperparámetros, análisis de errores, elegir modelo, ensambles, tablas Power Query (perfil, recortes, pasos, unpivot, anexar, combinar, cruces)
5. `dax-schema-lab` — Esquema estrella, relaciones, tabla de fechas, granularidad, USERELATIONSHIP, SCD, COUNTROWS/DISTINCTCOUNT, medida/columna/visual, SWITCH, CALCULATE/REMOVEFILTERS/KEEPFILTERS, RANKX, transición de contexto, inteligencia de tiempo (YTD/QTD/SPLY)
6. `bi-canvas-studio` — Media móvil, anomalías (sensibilidad), histogramas, IQR, correlación, árbol de descomposición, elegir visual, KPI, gráficos engañosos, menos es más, filtros, panel/informe, marcadores, paradoja de Simpson, conexiones, incremental/folding, RLS, analizador de rendimiento
7. `neural-forge` — Neurona/activaciones, backprop y gradient check, profundidad/init/norm/ResNet, mini-lotes, optimizadores (SGD/Momentum/RMSprop/Adam/AdamW), LR schedule/warmup/coseno/clip, dropout/early stopping/data augmentation, mismatch/train-dev, transferencia, multitarea, extremo a extremo
8. `vision-optics` — Convolución/filtros, padding/stride/pooling/parámetros, 1×1/MobileNet, IoU y NMS, rejilla/YOLO/anclajes, segmentación/U-Net, siamesa/triplet loss, transferencia de estilo
9. `sequence-llm-studio` — RNN/GRU/LSTM, wake word/bidireccional, embeddings, greedy/beam search, BLEU, atención Q/K/V, Transformer/posición/máscara/BERT/GPT, tokens/BPE, muestreo (temperatura/top-k/top-p)
10. `rl-arena` — Bandidos ε-greedy, rover γ/política, Q-learning/Bellman/suelo resbaladizo, trampas de recompensa, recomendadores (colaborativo, cold start, retrieval+ranking)
11. `ai-systems-lab` — Fábrica de LLM (preentrenamiento/SFT/RLHF/DPO/RLVR), preferencias/adulación, alucinaciones, RAG híbrido, agentes/MCP/errores compuestos, cuantización/LoRA/destilación/MoE, evaluación/contaminación/juez, difusión/flow matching/GAN/VAE, inyección de instrucciones/permisos/ley europea

## 4. Rigor Técnico Innegociable (MD-Apuntes.md §3)
1. Anexar pone filas debajo; combinar une por columna.
2. Anexar NO exige el mismo número de columnas (empareja por nombre, rellena null).
3. Columnas calculadas se evalúan al actualizar los datos; medidas (y cálculos visuales), por visual.
4. Mayor sensibilidad en detección de anomalías = banda más estrecha = MÁS anomalías.
5. `TOTALQTD` acumula el TRIMESTRE (3 meses), nunca cuatrimestre.
6. DirectQuery reduce tamaño de archivo, pero Import suele ser más rápido al interactuar.
7. XGBoost ajusta cada nuevo árbol a gradientes del error (residuos); reponderar muestras es AdaBoost.
8. En árboles se maximiza ganancia de información (= menor entropía ponderada) y en regresión se minimiza varianza ponderada (= mayor reducción de varianza).
9. NMS conserva la caja de MAYOR CONFIANZA y suprime las solapadas según umbral IoU.
10. AlexNet usaba Local Response Normalization (LRN), NO Batch Norm.
11. Transferencia de estilo: contenido de una capa profunda; estilo de varias capas (primera a última).
12. BLEU mide coincidencias de n-gramas con referencias; capta mal gramática y coherencia.
13. Embeddings viven en cientos/miles de dimensiones; bajar a 2D es solo para dibujar.
14. Train peor que test puede darse por dropout, pero también avisa de test fácil, pequeño o fuga de datos.
15. Calentamiento y bajada de α (coseno) SÍ se usan habitualmente hoy en Transformers.
16. NO incluir Q&A de Power BI (retiro feb 2027) ni visuales R/Python (retiro mayo 2027).
