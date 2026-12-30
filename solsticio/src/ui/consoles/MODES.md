# Especificación de Modos de las 11 Consolas — SOLSTICIO

Todas las consolas exportan `default { id, label, getDefaults(mission), evaluate(mission, state), render(container, mission, state, evalResult, onChange) }`.
**Regla clave para el contenido**: cada misión pasa `config.mode` (y parámetros opcionales), `defaults` (debe devolver `passed: false`) y `solution` (debe devolver `passed: true`).

## 1. `regression-lab` (`src/ui/consoles/regression-lab.js`)
Modos (`config.mode`):
- `'cost'`: sliders `{ w, b }` intentando minimizar MSE sobre `makeLinearData` (`targetR2` o `maxMse`).
- `'gradient'`: sliders `{ alpha, steps }` y toggles `{ simultaneous, normalize }`; evalúa convergencia sin divergir y coste bajo.
- `'scale'`: selector `{ normMode: 'none'|'max'|'mean'|'zscore' }` y slider `{ alpha }`; demuestra cómo la escala corrige el valle estirado.
- `'poly'`: sliders `{ degree, lambda }`, selector `{ regType: 'none'|'l2'|'l1'|'elastic' }`; evalúa `devMse <= maxDevMse` (y opcional `minZeroed` para `ml-lasso`).
- `'curves'`: selector `{ action: 'more-data'|'more-features'|'regularize'|'bigger-model' }` usando `config.scenario` (`'high-bias'|'high-variance'`), muestra errores humano/train/dev y curvas.
- `'series'`: selector `{ method: 'naive'|'seasonal-naive'|'ma'|'ets' }`, slider `{ alpha }`; evalúa `rmse <= maxRmse`.
- `'drift'`: toggle `{ retrain, monitorPsi }` y slider `{ alertThreshold }`; usa `makeDriftData` con `shift` real y evalúa detección/corrección de deriva.

## 2. `classifier-2d` (`src/ui/consoles/classifier-2d.js`)
Modos (`config.mode`):
- `'logistic'`: sliders `{ l2, alpha }`, selector `{ loss: 'mse'|'crossentropy' }` sobre datos binarios 2D; evalúa `accuracy >= minAcc` y `loss === 'crossentropy'`.
- `'multiclass'`: selector `{ outputMode: 'binary'|'softmax'|'multilabel' }`, `config.targetMode` (`'softmax'` o `'multilabel'`).
- `'tree'`: sliders `{ maxDepth, minSamples }`, selector `{ criterion: 'entropy'|'gini'|'variance' }`; evalúa `valAcc >= minAcc` (o `valRmse <= maxRmse` si `task==='reg'`).
- `'forest'`: slider `{ nTrees, maxDepth }`; Random Forest con bootstrap vs 1 árbol.
- `'boosting'`: slider `{ nTrees, lr, maxDepth }`; Gradient Boosting sobre **gradientes/residuos**.
- `'knn'`: slider `{ k }` + toggle `{ normalize }`; evalúa `valAcc >= minAcc`.
- `'naivebayes'`: toggles `{ useLogProb, laplaceSmoothing }` sobre caso de spam/estafa.
- `'svm'`: selector `{ kernel: 'linear'|'rbf' }`, sliders `{ C, gamma }`; evalúa `accuracy >= minAcc` y no sobreajustar.
- `'kmeans'`: slider `{ k }`; muestra codo + silueta real (`config.targetK`).
- `'dbscan'`: sliders `{ eps, minPts }` sobre `makeMoons2D` o anillos con ruido.
- `'pca'`: slider `{ components }` (`1|2`) + selector `{ purpose: 'compress'|'plot2d' }`; evalúa varianza retenida.
- `'anomalies'`: selector `{ method: 'gaussian'|'isolation' }`, slider `{ eps }` (`0.005..0.25`); evalúa recall de anomalías y bajas falsas alarmas.

## 3. `threshold-metrics` (`src/ui/consoles/threshold-metrics.js`)
Modos (`config.mode`):
- `'threshold'`: slider `{ threshold }` (`0.05..0.95`) con `costFP`, `costFN`, `minRecall`, `minPrecision`; calcula matriz confusión y coste total real.
- `'roc'`: selector `{ pick: 'A'|'B' }` comparando dos curvas ROC reales y slider `{ threshold }`.
- `'imbalanced'`: selector `{ metric: 'accuracy'|'f1'|'pr-auc', remedy: 'none'|'class-weight'|'oversample' }` + slider `{ threshold }`.
- `'calibration'`: selector `{ method: 'none'|'platt'|'temp' }`; muestra diagrama de fiabilidad, Brier y ECE reales.
- `'reg-metrics'`: selector `{ pick: 'A'|'B'|'dummy', metric: 'mae'|'rmse'|'r2' }`; compara modelos frente a modelo tonto (media).
- `'fairness'`: sliders `{ thrA, thrB }`, toggle `{ equalizeOpportunity }`; compara tasas entre grupo A y B.
- `'explain'`: selector `{ topFeature: string }` tras ver importancia por permutación real y toggle `{ method: 'permutation'|'shap' }`.
- `'causal'`: selector `{ decision: 'rollout'|'ab-test'|'abandon', view: 'aggregate'|'segmented' }`; usa `makeConfoundedABData` (paradoja de Simpson real).

## 4. `data-forge` (`src/ui/consoles/data-forge.js`)
Modos (`config.mode`):
- `'classify-tasks'`: asignaciones `{ answers: { [idx]: optValue } }` (usado en `ml-tipos`, `ml-indices`, `ml-elegir`, `ml-errores`…).
- `'vectorize'`: selector `{ approach: 'loop'|'vectorized', transpose: boolean }`, compara tiempos simulados transparentes y dimensiones de matriz.
- `'clean'`: checkboxes `{ steps: string[] }` (`'dedupe'|'impute'|'units'|'outliers'`).
- `'encode'`: selector `{ method: 'raw-text'|'integer-id'|'onehot'|'ordinal'|'target' }` para variable nominal/ordinal/alta cardinalidad.
- `'split'`: sliders `{ trainPct, devPct, testPct }`, toggle `{ sameDistribution }`; verifica suma 100%, sin desbalance grave y misma distribución.
- `'leakage'`: toggle `{ splitBeforePrep: boolean }` y selector `{ featureSelectInsideCV: boolean }`; llama a `evaluateLeakageExperiment` real!
- `'kfold'`: selector `{ cvMode: 'random'|'group'|'temporal' }`, slider `{ k }`.
- `'hyper'`: selector `{ searchMode: 'manual'|'grid'|'random'|'bayes' }`, slider `{ budget }`.
- `'ensemble'`: selector `{ mode: 'single'|'voting'|'stacking' }`, checkboxes `{ members: string[] }`.
- `'bi-profile'`: toggles `{ inspectNulls, inspectDuplicates, inspectOutliers }`, selector `{ targetIssue }`.
- `'bi-textdate'`: selector `{ op: 'left'|'mid'|'right'|'date' }`, sliders `{ start, len }`.
- `'bi-steps'`: checkboxes/orden `{ steps: string[] }` sobre tabla sucia real (`runPowerQuerySteps`).
- `'bi-unpivot'`: toggle `{ unpivot: boolean }`, selector `{ attrName }`.
- `'bi-append-merge'`: selector `{ op: 'append'|'merge' }` y toggle `{ matchByName: boolean }` usando `appendTables` / `mergeTables` reales (tablas con distinto nº de columnas!).
- `'bi-join'`: selector `{ joinType: 'left'|'right'|'inner'|'full'|'anti' }`, toggle `{ dedupeRight: boolean }`; detecta explosión de filas por duplicados.

## 5. `dax-schema-lab` (`src/ui/consoles/dax-schema-lab.js`)
Modos (`config.mode`):
- `'star'`: selector `{ schemaMode: 'flat'|'star'|'snowflake'|'manyToMany' }`, toggles `{ hasDateTable, dedupeDimKeys }`.
- `'relations'`: toggles `{ activeRel, bidi, dateTableSorted, grainFix }` + selector `{ filterStore }`.
- `'dates'`: toggle `{ hasDateTable, sortByMonthNum }`; muestra abril primero si no está ordenada.
- `'grain'`: selector `{ granularity: 'monthly-repeat'|'bridge-table'|'split-target' }`.
- `'userel'`: selector `{ dateField: 'orderDate'|'shipDate' }`, toggle `{ useInactive }`.
- `'scd'`: selector `{ scdMode: 'type1'|'type2' }`.
- `'count'`: selector `{ fn: 'COUNTROWS'|'COUNTA'|'COUNTBLANK'|'DISTINCTCOUNT' }`.
- `'placement'`: selector `{ kind: 'column'|'measure'|'visual' }` (evalúa regla real de actualización vs por visual).
- `'context'`: toggle `{ useMeasure: boolean }`, selector `{ filterCity }`.
- `'switch'`: toggle `{ descending: boolean }` en tramos de `SWITCH`.
- `'calculate'`: selector `{ modifier: 'none'|'all'|'removefilters'|'allselected'|'keepfilters' }`, `config.goal` (`'pct-total'|'keep-filter'`).
- `'rankx'`: toggles `{ useAll, checkHasOneValue }`.
- `'transition'`: selector `{ expr: 'measure-sumx'|'bare-sum'|'calculate-sum' }`.
- `'time'`: selector `{ fn: 'TOTALYTD'|'TOTALQTD'|'TOTALMTD'|'SPLY' }`, toggle `{ hasDateTable }`, slider `{ cutoffMonth }`.

## 6. `bi-canvas-studio` (`src/ui/consoles/bi-canvas-studio.js`)
Modos (`config.mode`):
- `'moving-avg'`: slider `{ window }` (`1..12`) sobre serie ruidosa.
- `'anomaly'`: slider `{ sensitivity }` (`10..95`) y `{ window }`; más sensibilidad = banda más estrecha = **más anomalías**!
- `'histogram'`: slider `{ bins }` (`2..20`).
- `'outliers'`: toggle `{ excludeOutliers, showMedian }` usando `iqrOutliers`.
- `'correlation'`: toggle `{ removeOutlierPoint }`, muestra r y r² en vivo.
- `'decomp'`: selector `{ splitDim: string }` buscando la mayor causa de fuga (`decompositionTree`).
- `'visual'`: selector `{ visualType: 'bar'|'line'|'scatter'|'pie'|'radar'|'kpi'|'table' }` según `config.goal`.
- `'kpi'`: toggles `{ showTarget, showTrend, showContext }`.
- `'misleading'`: toggles `{ zeroBaseline, fullPeriod }` (elimina eje truncado y cherry-picking).
- `'clutter'`: slider `{ visualCount }` y toggles `{ removeRadar, remove3D, clearHierarchy }`.
- `'filters'`: selector `{ filterScope: 'visual'|'page'|'report' }`.
- `'panel'`: selector `{ format: 'dashboard'|'report-drillthrough'|'tooltip' }`.
- `'bookmarks'`: toggles `{ keepDataState, clearUnwantedFilter, buttonAction }`.
- `'simpson'`: selector `{ view: 'total'|'segmented', decision: string }` usando `simpsonParadoxBreakdown`.
- `'connection'`: selector `{ mode: 'import'|'directquery'|'live'|'directlake' }` + `config.needsRealTime` / `config.inFabric`.
- `'incremental'`: toggles `{ incremental, preserveFolding }`.
- `'rls'`: selector `{ role: 'all'|'region-only'|'none' }`, verifica `leakedOtherRegions === false`.
- `'perf'`: toggles `{ starSchema, dropUnusedCols, optimizeDax }`.

## 7. `neural-forge` (`src/ui/consoles/neural-forge.js`)
Modos (`config.mode`):
- `'mlp'`: slider `{ hidden, layers }`, selector `{ activation: 'linear'|'relu'|'sigmoid'|'tanh'|'gelu' }`.
- `'backprop'`: selector `{ action: 'fix-sign'|'check-grad'|'keep-bug' }`, slider `{ eps }`.
- `'deep'`: selector `{ init: 'zeros'|'random'|'he', norm: 'none'|'batch'|'layer' }`, toggle `{ residual }`, slider `{ depth }`.
- `'minibatch'`: slider `{ batchSize }` (`1|8|32|256`).
- `'optimizer'`: selector `{ optimizer: 'sgd'|'momentum'|'rmsprop'|'adam'|'adamw' }`, slider `{ lr }`.
- `'lrschedule'`: selector `{ mode: 'constant'|'decay'|'warmup-cosine' }`, slider `{ clipNorm }`, `{ baseLr }`.
- `'regularize'`: slider `{ dropout, l2 }`, toggles `{ earlyStop, augment }`.
- `'mismatch'`: selector `{ diagnosis: 'bias'|'variance'|'mismatch'|'label-noise', action: string }` (muestra errores humano/train/train-dev/dev!).
- `'transfer'`: selector `{ strategy: 'from-scratch'|'freeze-base'|'full-finetune' }`.
- `'multitask'`: toggle `{ sharedBackbone, balanceLoss }`.
- `'endtoend'`: selector `{ architecture: 'end-to-end'|'pipeline' }` según tamaño de dataset (`config.dataSize`).

## 8. `vision-optics` (`src/ui/consoles/vision-optics.js`)
Modos (`config.mode`):
- `'conv'`: selector `{ kernel: 'identity'|'blur'|'vertical-edge'|'horizontal-edge' }`.
- `'sizes'`: sliders `{ padding, stride, pool }`, calcula tamaño de salida y parámetros exactos.
- `'light'`: toggle `{ conv1x1, separable }`; compara parámetros estándar vs MobileNet separable.
- `'nms'`: sliders `{ iouThreshold, scoreThreshold }`, toggle `{ useNMS }`; **siempre conserva la caja de mayor confianza**.
- `'grid'`: selector `{ detector: 'sliding'|'yolo' }`, toggle `{ anchorBoxes }`.
- `'segment'`: selector `{ arch: 'bbox'|'unet-skip'|'lowres' }`, slider `{ threshold }`.
- `'siamese'`: slider `{ margin }`, selector `{ loss: 'softmax'|'triplet' }`.
- `'style'`: slider `{ contentLayer, styleWeight }`, toggles `{ multiStyleLayers }` (contenido = capa profunda, estilo = múltiples capas 1..5).

## 9. `sequence-llm-studio` (`src/ui/consoles/sequence-llm-studio.js`)
Modos (`config.mode`):
- `'memory'`: selector `{ cell: 'rnn'|'gru'|'lstm' }`, slider `{ length }`.
- `'voice'`: toggle `{ bidirectional, wakeWordWindow }`.
- `'embeddings'`: selector `{ dimMode: 'full-dim'|'2d-storage', op: string }`; demuestra aritmética en alta dimensión (2D solo para pintar!).
- `'beam'`: slider `{ beamWidth }` (`1..5`).
- `'bleu'`: selector `{ evalChoice: 'trust-bleu'|'bleu-plus-human' }`, muestra una frase con negación rota que saca buen BLEU pero pierde el sentido.
- `'attention'`: selector `{ queryToken: number, heads: number }`, pinta heatmap Q·K real.
- `'transformer'`: toggles `{ usePosEnc }`, selector `{ maskMode: 'causal'|'bidirectional' }` (GPT vs BERT).
- `'tokens'`: slider `{ merges }` (`0..6`), compara nº de tokens por palabra.
- `'sampling'`: sliders `{ temperature, topK, topP }`, muestra distribución softmax y entropía real.

## 10. `rl-arena` (`src/ui/consoles/rl-arena.js`)
Modos (`config.mode`):
- `'bandit'`: slider `{ epsilon, steps }`.
- `'rover'`: sliders `{ gamma, epsilon }`.
- `'qlearning'`: sliders `{ alpha, gamma, slippery, episodes }`.
- `'reward-hack'`: selector `{ mode: 'naive'|'aligned' }`.
- `'collab'`: toggle `{ normalizeMean }`.
- `'coldstart'`: selector `{ strategy: 'collab'|'content'|'hybrid' }`.
- `'twostage'`: slider `{ retrievalK, diversityBoost }`.

## 11. `ai-systems-lab` (`src/ui/consoles/ai-systems-lab.js`)
Modos (`config.mode`):
- `'factory'`: toggles/orden `{ stages: string[] }` (`'pretrain'|'sft'|'dpo'|'rlvr'`).
- `'prefs'`: selector `{ method: 'none'|'rlhf'|'dpo' }`, toggle `{ penalizeSycophancy }`.
- `'hallucinate'`: sliders `{ abstainPenalty, wrongPenalty, correctReward }` (cambiando el incentivo para que decir «no lo sé» sea rentable).
- `'rag'`: slider `{ chunkSize, overlap, contextLimit }`, selector `{ mode: 'bm25'|'vector'|'hybrid' }`.
- `'agent'`: slider `{ steps, stepProb, maxRetries }`, toggles `{ verifyEachStep, useMCP }`.
- `'shrink'`: selector `{ precision: 'fp16'|'int8'|'int4' }`, toggles `{ lora, moe }`.
- `'eval'`: toggles `{ holdoutPrivate, checkContamination, blindJudge }`.
- `'diffusion'`: slider `{ currentStep, guidance }`, selector `{ genFamily: 'diffusion'|'flow'|'gan'|'vae' }`.
- `'security'`: toggles `{ isolateUntrusted, leastPrivilege, discloseAI }` (inyección de instrucciones, permisos y Ley Europea de IA).
