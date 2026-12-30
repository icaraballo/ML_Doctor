# Temario de Power BI: índice

40 lecciones, todas probadas con `app/probar.mjs`. `_comun.js` son ayudas de cálculo, no una lección.
Origen: BI n = apuntes de Iñigo (número del PDF) · N = teoría añadida (MD-Teoria-Que-Falta).

| id | Título | Herramienta que da | Nivel | Requisitos | Origen | Estado |
|---|---|---|---|---|---|---|
| **1. Preparar tablas** | | | | | | |
| bi-perfil | Algo huele mal en esta tabla | Perfil de columnas (data profiling) | 1 | — | BI 5, BI 4, BI 12 | en verde |
| bi-recortes | El código lo dice todo | Cortar textos y montar fechas (LEFT, MID, RIGHT, DATE) | 1 | — | BI 13, BI 2 | en verde |
| bi-pasos | Cuatro formas de escribir Vigo | Pasos aplicados de Power Query (applied steps) | 1 | bi-perfil | BI 1, BI 5, BI 6 | en verde |
| bi-ancho | Un mes en cada columna | Anular dinamización de columnas (unpivot) | 1 | — | BI 6 | en verde |
| bi-combinar | ¿Debajo o al lado? | Anexar y combinar (append / merge) | 1 | — | BI 6, BI 7 | en verde |
| bi-cruce | El cruce que infla la caja | Tipos de combinación (left, right, inner, full, anti join) | 2 | bi-combinar | BI 6 | en verde |
| **2. Modelo de datos** | | | | | | |
| bi-estrella | La sábana de las ocho columnas | Esquema de estrella (star schema) | 2 | bi-combinar | BI 7 | en verde |
| bi-relaciones | El filtro no llega | Relaciones entre tablas (relationships) | 2 | bi-estrella | BI 8, BI 10 | en verde |
| bi-fechas | Abril va el primero | Tabla de fechas (date table) | 1 | — | BI 1, BI 2, BI 8, BI 11 | en verde |
| bi-grano | El objetivo que se multiplica | Granularidad (granularity) | 3 | bi-relaciones, bi-fechas | BI 8 | en verde |
| bi-dos-fechas | Pedido en mayo, entregado en junio | Relación inactiva (USERELATIONSHIP) | 3 | bi-relaciones, bi-fechas | BI 8, BI 9 | en verde |
| bi-historial | La clienta que se mudó | Dimensión que cambia con el tiempo (slowly changing dimension (SCD)) | 3 | bi-estrella | N | en verde |
| **3. DAX** | | | | | | |
| bi-contar | ¿Cuántos pacientes tengo? | Funciones de recuento (COUNTROWS, COUNTA, DISTINCTCOUNT…) | 1 | — | BI 10 | en verde |
| bi-medida | El margen que no cuadra | Medida (measure) | 2 | — | BI 2, BI 10, N | en verde |
| bi-contexto | Cada casilla mira sus filas | Contexto de filtro (filter context) | 2 | bi-medida | BI 2, BI 10 | en verde |
| bi-switch | Todos salen bronce | SWITCH (SWITCH) | 2 | — | BI 4, BI 9, BI 10, BI 11 | en verde |
| bi-calculate | El porcentaje que siempre da 100 | CALCULATE (CALCULATE) | 3 | bi-contexto | BI 10, BI 11, N | en verde |
| bi-pisar | El café sale en todas las filas | KEEPFILTERS (KEEPFILTERS) | 4 | bi-calculate | N | en verde |
| bi-ranking | Todos son el número uno | RANKX con ALL (RANKX, ALL, HASONEVALUE) | 3 | bi-contexto | BI 10, BI 11 | en verde |
| bi-transicion | Todos los días venden lo mismo | Transición de contexto (context transition) | 4 | bi-calculate | BI 10, BI 11, N | en verde |
| bi-donde | ¿Dónde hago esta cuenta? | Columna, medida o cálculo visual (calculated column, measure, visual calculation) | 4 | bi-medida, bi-pasos | BI 6, BI 8, BI 10, N | en verde |
| **4. El tiempo** | | | | | | |
| bi-tiempo | Agosto parece una ruina | Inteligencia de tiempo (time intelligence) | 3 | bi-fechas, bi-calculate | BI 11, BI 13 | en verde |
| bi-movil | El gráfico con hipo | Media móvil (rolling average) | 2 | — | BI 13 | en verde |
| bi-alarma | La alarma que no calla | Detección de anomalías (anomaly detection) | 2 | bi-movil | BI 13 | en verde |
| **5. Explorar** | | | | | | |
| bi-tramos | ¿Un público o dos? | Histograma y tramos (histogram, bins) | 1 | — | BI 4, BI 12 | en verde |
| bi-atipicos | El ático que sube la media | Valores atípicos y rango intercuartílico (outliers, IQR) | 2 | bi-tramos | BI 12 | en verde |
| bi-correlacion | Un punto lo cambia todo | Correlación y dispersión (correlation, scatter plot) | 2 | bi-atipicos | BI 3, BI 12, N | en verde |
| bi-arbol | ¿Por dónde se escapan? | Árbol de descomposición (decomposition tree) | 2 | bi-contexto | BI 4, BI 13 | en verde |
| **6. Mostrar y leer** | | | | | | |
| bi-visual | ¿Qué dibujo le pongo? | Elegir el visual (choosing the right visual) | 1 | — | BI 1, BI 3, BI 4 | en verde |
| bi-kpi | Un 82, ¿es bueno o malo? | Indicador clave (KPI) | 1 | — | BI 3 | en verde |
| bi-enganos | Las ventas se disparan | Leer un gráfico con ojo crítico (truncated axis, cherry-picking) | 1 | — | BI 3, BI 9 | en verde |
| bi-menos | Once cosas en una pantalla | Menos es más (reducing cognitive load) | 2 | bi-visual, bi-kpi | BI 3, BI 14, BI 15 | en verde |
| bi-filtros | A cada gráfico, su filtro | Niveles de filtro e interacciones (visual, page and report filters) | 2 | bi-contexto | BI 1, BI 3, BI 12 | en verde |
| bi-panel | ¿Una hoja o un libro? | Panel e informe (dashboard, report, drill through, tooltip) | 2 | bi-visual | BI 14, BI 15 | en verde |
| bi-informe | El botón que me borra el filtro | Marcadores y botones (bookmarks, buttons) | 3 | bi-filtros | BI 14, BI 15 | en verde |
| bi-simpson | Gana en todo y pierde en el total | Paradoja de Simpson (Simpson’s paradox) | 3 | bi-enganos, bi-contexto | N, BI 9 | en verde |
| **7. Publicar y mantener** | | | | | | |
| bi-conexion | El panel de ayer | Modos de conexión (Import, DirectQuery, live connection) | 3 | bi-relaciones | BI 16, N | en verde |
| bi-incremental | Cuatro horas cada noche | Actualización incremental y plegado de consultas (incremental refresh, query folding) | 4 | bi-conexion, bi-pasos | BI 16, N | en verde |
| bi-permisos | El comercial que lo ve todo | Seguridad a nivel de fila (row-level security (RLS)) | 3 | bi-filtros | BI 11, BI 17 | en verde |
| bi-lento | Nueve segundos por clic | Analizador de rendimiento (Performance analyzer) | 3 | bi-medida, bi-menos | BI 7, BI 8 | en verde |

## Qué cubre de cada PDF
| PDF | Dónde está |
|---|---|
| BI 1 Introducción | bi-pasos, bi-fechas, bi-filtros, bi-visual |
| BI 2 DAX | bi-medida, bi-contexto, bi-fechas |
| BI 3 Visualización | bi-visual, bi-kpi, bi-menos, bi-correlacion |
| BI 4 Fuga de clientes | bi-arbol, bi-tramos, bi-switch |
| BI 5 Preparación | bi-perfil, bi-pasos |
| BI 6 Transformación | bi-pasos, bi-ancho, bi-combinar, bi-cruce, bi-donde |
| BI 7 Modelado | bi-estrella, bi-combinar, bi-lento |
| BI 8 Modelado intermedio | bi-relaciones, bi-grano, bi-dos-fechas, bi-lento |
| BI 9 RRHH | bi-dos-fechas, bi-switch, bi-simpson |
| BI 10 Funciones DAX | bi-contar, bi-medida, bi-contexto, bi-calculate, bi-ranking |
| BI 11 DAX intermedio | bi-switch, bi-ranking, bi-tiempo, bi-permisos |
| BI 12 Análisis exploratorio | bi-tramos, bi-atipicos, bi-correlacion |
| BI 13 Tendencias | bi-movil, bi-alarma, bi-arbol, bi-recortes |
| BI 14 Informes | bi-panel, bi-informe |
| BI 15 Diseño de informes | bi-menos, bi-informe |
| BI 16 Conexiones | bi-conexion, bi-incremental |
| BI 17 Publicación | bi-permisos |
| Añadido (N) | bi-historial, bi-calculate, bi-pisar, bi-transicion, bi-donde, bi-simpson, bi-conexion, bi-incremental |

## Solo explicado, sin nada que tocar (campo `mas`)
Copo de nieve · transponer · jerarquías · CROSSFILTER y RELATED · SUMMARIZE, ADDCOLUMNS y VALUES · operadores · medidas rápidas · DATEDIFF y WEEKDAY · TOTALQTD, TOTALMTD y DATESBETWEEN · ciclo y tendencia · elementos influyentes clave · mapas · múltiplos pequeños · temas y vista móvil · parámetros y puerta de enlace · grupos de cálculo y funciones propias · Direct Lake · promocionar, certificar y envíos por correo.

## Fuera, y por qué
| Tema | Motivo |
|---|---|
| Preguntas y respuestas (BI 14) | Microsoft lo retira en febrero de 2027 |
| Visuales de R y Python (BI 16) | Se retiran en mayo de 2027 |
| Reacción emocional del público (BI 3) | Es un consejo de presentación; lo aprovechable (contexto y acción) está en bi-kpi |
| Gráficos radar y tornado (BI 3) | Se nombran en bi-menos solo como pieza que sobra |
| Escribir M en el editor avanzado (BI 6) | Pide programar; bi-pasos y bi-donde explican qué hace M y en qué se distingue de DAX |
| NEXTDAY y SELECTCOLUMNS (BI 11) | Funciones sueltas, sin una idea nueva detrás |
| Plantillas de informe y pasos de menú (BI 17 y otros) | Son clics de la herramienta y cambian con cada versión |
| Calendarios propios (N) | Seguía en pruebas en la documentación consultada |
| Copilot (N) | No se puede simular con honestidad en el navegador |
| Huecos en los datos: rellenar o borrar (BI 12) | Lo lleva ml-limpiar; aquí solo se detectan en bi-perfil |

## Errores de los apuntes que no se han copiado
Anexar y combinar cruzados · mismo número de columnas para anexar · columnas calculadas «por visual» · más sensibilidad, menos anomalías · TOTALQTD como cuatrimestre · DirectQuery como lo más rápido.

## Cifras inventadas
Los datos son simulados con semilla y los resultados se calculan. Los tiempos de bi-lento, bi-conexion y bi-incremental y los segundos de lectura de bi-menos salen de un modelo sencillo hecho para el juego, no de medir Power BI. El jugador lo lee en «más».
