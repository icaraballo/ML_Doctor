// Definición de la tripulación, las 3 islas y los 21 sectores de SOLSTICIO · Archipiélago de Datos

export const CREW = {
  vera: {
    id: 'vera',
    name: 'Capitana Vera',
    role: 'Gobernanza y Puerto Tabular',
    color: '#2A7B7C',
    accent: '#C98A3A',
    motto: 'Si la tabla miente, el viento nos empuja al arrecife.',
  },
  nilo: {
    id: 'nilo',
    name: 'Botanista Nilo',
    role: 'Invernaderos y Ecología',
    color: '#3F7D58',
    accent: '#D9A441',
    motto: 'Cada semilla tiene ruido; la paciencia revela el patrón.',
  },
  taro: {
    id: 'taro',
    name: 'Maquinista Taro',
    role: 'Turbinas, Sensores y Modelos',
    color: '#C75D3A',
    accent: '#2B4C59',
    motto: 'Mide antes de apretar el tornillo. Una señal falsa quema el motor.',
  },
  alba: {
    id: 'alba',
    name: 'Cronista Alba',
    role: 'Cartografía, Datos e Informes',
    color: '#38618C',
    accent: '#D97B43',
    motto: 'Un buen mapa no esconde lo incómodo: lo señala con escala limpia.',
  },
  kael: {
    id: 'kael',
    name: 'Piloto Kael',
    role: 'Autómatas, Drones y Mentes',
    color: '#6C4F82',
    accent: '#3F9A8E',
    motto: 'Lo que no se comprueba paso a paso se desvía en la niebla.',
  },
};

export const ISLANDS = [
  {
    id: 'bi',
    name: 'Puerto Tabular',
    subtitle: 'Power BI · Modelado, DAX e Informes',
    badge: '40 instrumentos',
    color: '#2A7B7C',
    accent: '#C98A3A',
    captain: 'vera',
    description: 'El puerto donde llegan los registros de mareas, almacenes y cosechas. Hay que limpiar tablas, tejer estrellas, dominar DAX y diseñar tableros honestos.',
    sectors: [
      { id: 'bi-1', name: 'Muelles de Carga', desc: 'Preparación y limpieza de tablas (Power Query)', icon: '⚓', expected: 6 },
      { id: 'bi-2', name: 'Canales Estrella', desc: 'Modelo de datos, relaciones, fechas e historial', icon: '✦', expected: 6 },
      { id: 'bi-3', name: 'Forja DAX', desc: 'Contexto de filtro, CALCULATE, RANKX y transición', icon: '⌘', expected: 9 },
      { id: 'bi-4', name: 'Mareas del Tiempo', desc: 'Inteligencia temporal, medias móviles y alarmas', icon: '〰', expected: 3 },
      { id: 'bi-5', name: 'Sonda Exploratoria', desc: 'Histogramas, atípicos, correlación y descomposición', icon: '◎', expected: 4 },
      { id: 'bi-6', name: 'Mirador del Consejo', desc: 'Visuales honestos, filtros, diseño y paradoja de Simpson', icon: '◫', expected: 8 },
      { id: 'bi-7', name: 'Sala de Máquinas BI', desc: 'Conexiones, plegado, permisos RLS y rendimiento', icon: '⚙', expected: 4 },
    ],
  },
  {
    id: 'ml',
    name: 'Observatorio de Campo',
    subtitle: 'Machine Learning Clásico',
    badge: '42 instrumentos',
    color: '#C75D3A',
    accent: '#3F7D58',
    captain: 'taro',
    description: 'Los bancos de prueba de las cosechas, las corrientes y los créditos. Descubre cómo aprende un modelo, detecta trampas de evaluación y elige la herramienta justa.',
    sectors: [
      { id: 'ml-1', name: 'Taller de Calibración', desc: 'Gradiente, coste, escala y curvas polinómicas', icon: '⊿', expected: 7 },
      { id: 'ml-2', name: 'Depuradora de Registros', desc: 'Limpieza, categorías, particiones y fuga de datos', icon: '⏣', expected: 4 },
      { id: 'ml-3', name: 'Fronteras y Alertas', desc: 'Logística, umbrales, ROC/AUC, desequilibrio y calibración', icon: '◐', expected: 6 },
      { id: 'ml-4', name: 'Banco de Pruebas', desc: 'Métricas, sesgo/varianza, Lasso, k-fold e hiperparámetros', icon: '⌖', expected: 7 },
      { id: 'ml-5', name: 'Arsenal Clásico', desc: 'Árboles, bosques, boosting, k-NN, Bayes, SVM y ensambles', icon: '⟁', expected: 9 },
      { id: 'ml-6', name: 'Cartografía Sin Etiquetas', desc: 'K-Means, DBSCAN, PCA y detección de anomalías', icon: '◌', expected: 4 },
      { id: 'ml-7', name: 'Clima Real y Ética', desc: 'Series temporales, deriva, explicabilidad, equidad y causa', icon: '◈', expected: 5 },
    ],
  },
  {
    id: 'ia',
    name: 'Cúpula Neural',
    subtitle: 'Deep Learning, Visión, RL e IA Moderna',
    badge: '44 instrumentos',
    color: '#6C4F82',
    accent: '#3F9A8E',
    captain: 'kael',
    description: 'La torre donde las redes miran, leen, deciden y generan. Calibra gradientes profundos, óptica de drones, atención, bandidos, RAG y seguridad ante inyecciones.',
    sectors: [
      { id: 'ia-1', name: 'Núcleo de Neuronas', desc: 'Capas, backprop, inicialización, optimizadores y regularización', icon: '⬡', expected: 7 },
      { id: 'ia-2', name: 'Plan de Expedición', desc: 'Mismatch, transferencia, multitarea y extremo a extremo', icon: '🧭', expected: 4 },
      { id: 'ia-3', name: 'Óptica de Drones', desc: 'Convolución, tamaños, IoU/NMS, YOLO, segmentación y estilo', icon: '▣', expected: 8 },
      { id: 'ia-4', name: 'Torre de Lenguaje', desc: 'RNN/LSTM, voz, embeddings, beam search, BLEU y Transformers', icon: '≡', expected: 7 },
      { id: 'ia-5', name: 'Brújula de Gustos', desc: 'Filtrado colaborativo, arranque en frío y dos etapas', icon: '✧', expected: 3 },
      { id: 'ia-6', name: 'Arena de Autómatas', desc: 'Bandidos, horizonte γ, Q-learning y trampas de recompensa', icon: '⚑', expected: 4 },
      { id: 'ia-7', name: 'Oráculo Generativo', desc: 'Tokens, muestreo, RLHF/DPO, RAG, agentes, difusión y seguridad', icon: '✴', expected: 11 },
    ],
  },
];

export const ISLAND_BY_ID = Object.fromEntries(ISLANDS.map(isl => [isl.id, isl]));

export const SECTOR_BY_ID = {};
for (const isl of ISLANDS) {
  for (const sec of isl.sectors) {
    SECTOR_BY_ID[sec.id] = { ...sec, islandId: isl.id };
  }
}

export const MYTHS_DEBUNKED = [
  { area: 'Power BI', myth: 'Anexar une por columna y combinar apila filas.', truth: 'Es al revés: Anexar (append) pone filas debajo emparejando por nombre de columna; Combinar (merge) une columnas por una clave común.' },
  { area: 'Power BI', myth: 'Para anexar dos tablas deben tener el mismo número de columnas.', truth: 'No hace falta. Power Query empareja las columnas por su nombre y rellena con null las que falten en cada tabla.' },
  { area: 'Power BI', myth: 'Las columnas calculadas se recalculan por cada visual.', truth: 'Las columnas calculadas se evalúan al actualizar los datos (y guardan el resultado). Por visual se calculan las medidas (y los cálculos visuales sobre el propio gráfico).' },
  { area: 'Power BI', myth: 'A más sensibilidad en detección de anomalías, menos anomalías.', truth: 'Más sensibilidad estrecha la banda esperada y, por tanto, marca MÁS puntos como anomalías.' },
  { area: 'Power BI', myth: 'TOTALQTD acumula el cuatrimestre.', truth: 'QTD es Quarter-To-Date: acumula el TRIMESTRE (3 meses), no el cuatrimestre.' },
  { area: 'Power BI', myth: 'DirectQuery siempre mejora el rendimiento.', truth: 'Reduce el peso del archivo al no importar datos, pero para interactuar rápido suele ganar Import (o Direct Lake cuando los datos están en Fabric).' },
  { area: 'ML Clásico', myth: 'XGBoost funciona dando más peso a las filas falladas.', truth: 'Cada árbol nuevo de XGBoost se ajusta a los gradientes del error (residuos ponderados por derivada); reponderar muestras es más propio de AdaBoost.' },
  { area: 'ML Clásico', myth: 'En árboles se elige siempre la división de menor valor (o se confunde varianza con reducción).', truth: 'Se maximiza la ganancia de información (que equivale a minimizar la entropía ponderada). En regresión, se minimiza la varianza ponderada resultante, que equivale a maximizar la reducción de varianza.' },
  { area: 'Visión / DL', myth: 'La supresión no máxima (NMS) conserva la caja de mayor IoU.', truth: 'NMS ordena por confianza, conserva la caja MÁS segura y suprime las otras cajas que se solapen con ella por encima del umbral IoU.' },
  { area: 'Visión / DL', myth: 'AlexNet usaba Batch Normalization.', truth: 'AlexNet (2012) usaba Local Response Normalization (LRN); Batch Normalization llegó años después (2015).' },
  { area: 'Visión / DL', myth: 'En transferencia de estilo, el contenido sale de capas poco profundas y el estilo de las profundas.', truth: 'El contenido suele extraerse de una capa profunda; el estilo, de correlaciones (matrices de Gram) en varias capas, desde la primera hasta la última.' },
  { area: 'Texto / IA', myth: 'BLEU mide gramática y coherencia del texto.', truth: 'BLEU solo mide coincidencias de n-gramas con traducciones de referencia (con penalización de brevedad); capta mal la gramática y el significado.' },
  { area: 'Texto / IA', myth: 'Los embeddings pasan de 300 dimensiones a 2 para trabajar mejor.', truth: 'Los embeddings útiles viven en cientos o miles de dimensiones. Bajar a 2D (PCA/t-SNE/UMAP) solo sirve para visualizarlos en pantalla.' },
  { area: 'Deep Learning', myth: 'Si train va peor que test, siempre es buena señal.', truth: 'Puede ocurrir con dropout activo durante entrenamiento, pero también delata un test demasiado fácil, pequeño o con fuga de datos.' },
  { area: 'Deep Learning', myth: 'Bajar la tasa de aprendizaje α apenas se usa hoy en día.', truth: 'Al contrario: calentamiento inicial (warmup) + bajada en coseno de α es práctica estándar al entrenar Transformers y redes modernas.' },
];
