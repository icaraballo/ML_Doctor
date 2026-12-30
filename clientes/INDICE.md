# Clientes de la consultora

26 encargos, comprobados con todas las combinaciones de decisiones y todas sus semillas: aplicar la teoría gana siempre y, eligiendo a ciegas, gana como mucho una combinación de cada seis. Para repetir la comprobación: `node _probar.mjs [ids]`.

## Nivel 1

| Cliente | Negocio y sector | Encargo | Teoría que obliga a usar | Pago | Archivo |
|---|---|---|---|---|---|
| Rosa | La Sirena. Alimentación | El mejor julio de la historia | ¿Debajo o al lado? (bi-combinar); Cuatro formas de escribir Vigo (bi-pasos); La hoja que pasó el becario (ml-limpiar) | 700 € | cli-heladeria |
| Remedios | El Farol. Prensa | ¡Las ventas se disparan! | Las ventas se disparan (bi-enganos); El gráfico con hipo (bi-movil) | 750 € | cli-periodico |
| Lola | Pisos Lola. Vivienda | ¿Cuánto pido por este piso? | Siete recados sin mirar (ml-tipos); Los metros gritan (ml-normalizar); La caldera a tientas (ml-gradiente) | 800 € | cli-pisos |
| Germán | Hola Móvil. Telefonía | Madrid tiene la culpa | Un 82, ¿es bueno o malo? (bi-kpi); ¿Qué dibujo le pongo? (bi-visual); Abril va el primero (bi-fechas) | 900 € | cli-operadora |

## Nivel 2

| Cliente | Negocio y sector | Encargo | Teoría que obliga a usar | Pago | Archivo |
|---|---|---|---|---|---|
| Fermín | Talleres Hilo. Textil | A nadie le queda bien el uniforme | ¿Cuántas furgonetas hacen falta? (ml-kmeans); Los metros gritan (ml-normalizar) | 1100 € | cli-uniformes |
| Óscar | Gym Titán. Deporte | Se van sin decir adiós | Acierta el 98 % y no sirve de nada (ml-raros); ¿A quién llamo antes de que se vaya? (ml-umbral); Un 130 % de probabilidad (ml-logistica) | 1200 € | cli-gimnasio |
| Amparo | Zapatos Paso. Moda | Todas mis tiendas son la número uno | Todos son el número uno (bi-ranking); El margen que no cuadra (bi-medida); El porcentaje que siempre da 100 (bi-calculate); Agosto parece una ruina (bi-tiempo) | 1300 € | cli-zapaterias |
| Matilde | Caja Roble. Banca | ¿Y por qué me han dicho que no? | Una sola pregunta para el banco (ml-arbol); Se lo sabe de memoria (ml-sobreajuste); La cola que siempre pierde (ml-equidad); ¿Por qué me han dicho que no? (ml-explicar) | 1400 € | cli-banco |
| Irene | BioNorte. Salud | En el laboratorio nunca falla | Demasiado bueno para ser verdad (ml-fuga); Un examen con suerte (ml-cruzada); Sacó un diez y luego suspendió (ml-reparto) | 1500 € | cli-laboratorio |

## Nivel 3

| Cliente | Negocio y sector | Encargo | Teoría que obliga a usar | Pago | Archivo |
|---|---|---|---|---|---|
| Celia | Viento Sur. Energía | Se paró el molino número siete | La máquina que suena raro (ml-anomalias); Acierta el 98 % y no sirve de nada (ml-raros); Un punto lo cambia todo (bi-correlacion) | 1800 € | cli-turbinas |
| Ramiro | Bafles Eco. Electrónica | La red que no aprende nada | El teléfono escacharrado (ia-profunda); La recta que no se dobla (ia-neurona); Los metros gritan (ml-normalizar); La caldera a tientas (ml-gradiente) | 2000 € | cli-altavoces |
| Candela | Todo a Mano. Comercio electrónico | El cupón milagroso | El descuento que lo petó (ml-causa); Gana en todo y pierde en el total (bi-simpson) | 2000 € | cli-cupon |
| Noa | PetFoto. Aplicaciones | Mi gato no es un perro | Clava el examen y suspende en la calle (ia-mismatch); Se lo sabe de memoria (ml-sobreajuste); Tres mil euros y dos hornos (ml-curvas) | 2000 € | cli-mascotas |
| Tomás | Luz Clara. Energía | Compramos luz de más y nos sobra | ¿Cuánto pan hago mañana? (ml-series); En enero iba de cine (ml-deriva); Un examen con suerte (ml-cruzada) | 2100 € | cli-electrica |
| Bruno | Plaza Series. Entretenimiento | A todo el mundo le sale lo mismo | Gente como tú (ia-gustos); La clienta que acaba de entrar (ia-frio); Un millón de canciones (ia-escaparate); Se lo sabe de memoria (ml-sobreajuste) | 2100 € | cli-series |
| Marisa | Grupo Olmo. Recursos humanos | Somos 300 y el panel cuenta 900 | La sábana de las ocho columnas (bi-estrella); Pedido en mayo, entregado en junio (bi-dos-fechas); El comercial que lo ve todo (bi-permisos); El panel de ayer (bi-conexion) | 2200 € | cli-rrhh |

## Nivel 4

| Cliente | Negocio y sector | Encargo | Teoría que obliga a usar | Pago | Archivo |
|---|---|---|---|---|---|
| Joaquín | Setas del Valle. Naturaleza | ¿Esta seta se come? | No empieces de cero (ia-transferir); Parar a tiempo (ia-apagar); La caldera a tientas (ml-gradiente) | 2300 € | cli-setas |
| Paz | Tornillos Paz. Industria | La cámara cuenta de más | Tres coches, nueve multas (ia-cajas); La lupa que busca postes (ia-filtro); Que encajen las piezas (ia-tamanos) | 2400 € | cli-tornillos |
| Hugo | Cine Doré. Cine | Los subtítulos se comen media frase | No te cases con la primera (ia-haz); La nota de la traducción (ia-bleu); Diez fotos que salieron mal (ml-errores) | 2500 € | cli-festival |
| Inés | Latido. Salud | No cabe en la pulsera | Meterlo en el portátil (ia-adelgazar); Se lo sabe de memoria (ml-sobreajuste) | 2500 € | cli-pulsera |
| Valentina | Misión Ares. Espacio | El rover se conforma con poco | El rover se conforma con 40 (ia-rover); ¿Pruebo o me quedo? (ia-tragaperras); El robot tramposo (ia-trampa) | 2600 € | cli-rover |
| Clara | Hotel Miramar. Turismo | «No estaba nada sucio»: una estrella | ¿De quién hablábamos? (ia-memoria); ¿Qué banco? (ia-atencion); Rey menos hombre más mujer (ia-mapa) | 2700 € | cli-resenas |

## Nivel 5

| Cliente | Negocio y sector | Encargo | Teoría que obliga a usar | Pago | Archivo |
|---|---|---|---|---|---|
| Nerea | Imprenta Miró. Diseño e imprenta | Todos los carteles salen iguales | Un dibujo escondido en la nieve (ia-ruido); ¿Qué palabra viene ahora? (ia-siguiente) | 3200 € | cli-carteles |
| Emilio | Seguros Lince. Seguros | El asistente se lo inventa todo | Primero busca, luego habla (ia-rag); Contesta aunque no sepas (ia-alucina); Rey menos hombre más mujer (ia-mapa) | 3400 € | cli-seguros |
| Adela | Gestoría Pardo. Gestoría | El ayudante que obedece a cualquiera | El becario con herramientas (ia-agente); El correo que da órdenes (ia-correo) | 3700 € | cli-gestoria |
| Ernesto | Aeropuerto Sur. Aeropuerto | Mil maletas y ninguna en su avión | Diez fotos que salieron mal (ml-errores); ¿A quién llamo antes de que se vaya? (ml-umbral); En enero iba de cine (ml-deriva); Clava el examen y suspende en la calle (ia-mismatch) | 4500 € | cli-aeropuerto |

## Lecciones que todavía no usa ningún cliente

Están en la academia, con su reto, pero ningún encargo las pide aún. Son la lista de la que tirar para clientes nuevos.

- Machine learning: usadas 21 de 42. Sin usar: ml-coste, ml-indices, ml-vectorizar, ml-curva, ml-categorias, ml-roc, ml-multiclase, ml-calibrar, ml-metricas, ml-lasso, ml-hiper, ml-arbol-numero, ml-bosque, ml-boosting, ml-knn, ml-bayes, ml-svm, ml-elegir, ml-equipo, ml-densidad, ml-pca.
- Redes e IA: usadas 26 de 44. Sin usar: ia-atras, ia-lotes, ia-optimizar, ia-ritmo, ia-juntas, ia-extremo, ia-ligera, ia-rejilla, ia-pixel, ia-caras, ia-estilo, ia-voz, ia-transformer, ia-qtabla, ia-tokens, ia-fabrica, ia-preferencias, ia-examen.
- Power BI: usadas 17 de 40. Sin usar: bi-perfil, bi-recortes, bi-ancho, bi-cruce, bi-relaciones, bi-grano, bi-historial, bi-contar, bi-contexto, bi-switch, bi-pisar, bi-transicion, bi-donde, bi-alarma, bi-tramos, bi-atipicos, bi-arbol, bi-menos, bi-filtros, bi-panel, bi-informe, bi-incremental, bi-lento.

## Para quien monta

- Clientes con 2 intentos en vez de 3: cli-mascotas, cli-festival.
- `cli-resenas` entrena de verdad y tarda entre 1 y 2 segundos por intento: conviene enseñar que está trabajando.
- Las opciones ya vienen mezcladas: la buena no cae siempre en el mismo sitio.
