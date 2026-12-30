# Temario de machine learning: índice

Las 42 están escritas y en verde en `app/probar.mjs` (30-12-2026). Los ids son definitivos y empiezan por `ml-`.
Origen: A = apuntes de Iñigo · N = teoría añadida (MD-Teoria-Que-Falta).

| id | Título | Tema | Origen |
|---|---|---|---|
| **Bloque 1. Cómo aprende una máquina** | | | |
| ml-tipos | Siete recados sin mirar | supervisado / no supervisado, regresión / clasificación / grupos | A |
| ml-coste | El tasador a ojo | modelo, w, b, coste J | A |
| ml-gradiente | La caldera a tientas | descenso del gradiente, α, actualizar a la vez | A |
| ml-indices | La nota del que se fue | superíndices y subíndices | A |
| ml-vectorizar | Cuarenta presupuestos a mano | vectorización, medidas de matrices, transpuesta | A |
| ml-normalizar | Los metros gritan | normalización: máximo, media, z-score | A |
| ml-curva | Más abono, más tomates… hasta que no | varias variables, regresión polinómica, √x, ecuación normal | A |
| **Bloque 2. Preparar los datos** | | | |
| ml-limpiar | La hoja que pasó el becario | huecos, duplicados, unidades, atípicos | N |
| ml-categorias | El programa no sabe leer | one-hot, ordinal, por media del objetivo | A+N |
| ml-reparto | Sacó un diez y luego suspendió | train / dev / test, tamaños, misma distribución | A |
| ml-fuga | Demasiado bueno para ser verdad | fuga de datos | N |
| **Bloque 3. Decir sí o no** | | | |
| ml-logistica | Un 130 % de probabilidad | regresión logística, sigmoide, entropía cruzada | A |
| ml-umbral | ¿A quién llamo antes de que se vaya? | matriz de confusión, precisión, recall, F1 | A |
| ml-roc | Dos detectores de billetes falsos | curva ROC, AUC | N |
| ml-raros | Acierta el 98 % y no sirve de nada | clases desequilibradas y remedios | A+N |
| ml-multiclase | La peli que era dos cosas | softmax, multiclase y multietiqueta | A |
| ml-calibrar | Seguro al 95 %, y llovió | calibración | N |
| **Bloque 4. Saber si es bueno** | | | |
| ml-metricas | ¿Fallar 20.000 es mucho? | MAE, RMSE, R², modelo tonto | N |
| ml-sobreajuste | Se lo sabe de memoria | sesgo, varianza, regularización L2 | A |
| ml-curvas | Tres mil euros y dos hornos | curvas de aprendizaje, nivel humano, sesgo evitable | A |
| ml-lasso | Diez preguntas son muchas preguntas | L1 (Lasso), L2, Elastic-Net | N |
| ml-cruzada | Un examen con suerte | validación cruzada, por grupos y por fechas | N |
| ml-hiper | Ocho tiros a ciegas | hiperparámetros, búsqueda al azar, rejilla, panda o caviar | A+N |
| ml-errores | Diez fotos que salieron mal | análisis de errores, etiquetas mal puestas | A |
| **Bloque 5. Modelos clásicos** | | | |
| ml-arbol | Una sola pregunta para el banco | árboles, entropía, ganancia, Gini | A |
| ml-arbol-numero | El árbol con demasiadas ramas | árbol de regresión, varianza, profundidad, poda | A+N |
| ml-bosque | Un catador se equivoca, cuarenta no | muestreo con reemplazo, Random Forest | A |
| ml-boosting | El segundo pintor tapa los fallos del primero | XGBoost, LightGBM, CatBoost | A+N |
| ml-knn | Dime quiénes son tus vecinos | vecinos más cercanos | N |
| ml-bayes | El pulpo que coló la estafa | Naive Bayes | N |
| ml-svm | La calle más ancha posible | SVM y kernels | N |
| ml-elegir | Un martillo para todo | qué modelo para qué datos: regla sencilla, árbol o red | A+N |
| ml-equipo | El jurado de la feria | votación y stacking | N |
| **Bloque 6. Sin respuestas** | | | |
| ml-kmeans | ¿Cuántas furgonetas hacen falta? | K-Means, codo, silueta | A+N |
| ml-densidad | Dos ríos que se abrazan | DBSCAN, jerárquica, mezclas gaussianas | N |
| ml-pca | La foto que mejor lo cuenta | PCA, t-SNE, UMAP | A+N |
| ml-anomalias | La máquina que suena raro | anomalías, gaussiana, ε, Isolation Forest | A+N |
| **Bloque 7. En la vida real** | | | |
| ml-series | ¿Cuánto pan hago mañana? | pronóstico: ingenuo estacional, ETS, ARIMA | N |
| ml-deriva | En enero iba de cine | deriva, vigilancia, MLOps | A+N |
| ml-explicar | ¿Por qué me han dicho que no? | importancia por permutación, SHAP, LIME | N |
| ml-equidad | La cola que siempre pierde | equidad entre grupos | N |
| ml-causa | El descuento que lo petó | causa y coincidencia, prueba A/B | N |

## Solo se nombran, dentro de «Quiero saber más»

LightGBM y CatBoost, silueta, agrupación jerárquica, mezclas gaussianas, HDBSCAN, t-SNE y UMAP, Isolation Forest y LOF, ETS y ARIMA, SHAP y LIME, búsqueda bayesiana, Elastic-Net, TabPFN, kernels, doble descenso, modelos fundacionales de series y ecuación normal.

## Fuera

- **En el temario de redes e IA:** redes neuronales, activaciones, Adam, dropout, parada temprana, aumento de datos, transferencia, multitarea, extremo a extremo, datos de otro sitio (mismatch), recomendadores y refuerzo.
- **En el de Power BI:** la paradoja de Simpson.
- **Sin cubrir en ningún sitio, por avanzado o poco jugable:** regresión cuantílica, predicción conforme, procesos gaussianos, hashing de categorías, dependencia parcial, código de TensorFlow o Keras, e inferencia causal más allá de la prueba A/B.

## Qué se ha comprobado

- Cada una se abre a 360 px en un navegador de verdad, falla con una mala decisión y se gana con la buena.
- 36 de las 42 se jugaron 80 veces con mandos al azar, para ver que no se ganan sin pensar. Las más fáciles de acertar así son `ml-roc` (dos respuestas posibles) y `ml-metricas` (tres), en torno a 4 de cada 10. No se sortearon tipos, indices, vectorizar, limpiar, hiper ni errores.
- Los datos son inventados. Las cifras que se ven en pantalla se calculan en el momento.
