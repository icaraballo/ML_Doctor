# Temario de redes e IA: índice

44 lecciones, todas en verde con `probar.mjs` el 30-12-2026.

Los ids ya son definitivos y empiezan por `ia-`. Un archivo por lección: `<id>.js`.
Origen: A = apuntes de Iñigo · N = teoría añadida (MD-Teoria-Que-Falta).

| id | Título | Tema | Origen | Estado |
|---|---|---|---|---|
| **Bloque 1. Redes por dentro** | | | | |
| ia-neurona | La recta que no se dobla | neurona, capas, activaciones, capa de salida | A | lista |
| ia-atras | ¿De quién es la culpa? | propagación adelante y atrás, comprobación del gradiente | A | lista |
| ia-profunda | El teléfono escacharrado | inicialización (ceros, azar, He), gradiente que se desvanece o explota, normalización por lotes y por capa, atajos (ResNet) | A+N | lista |
| ia-lotes | ¿Cada cuánto corriges? | mini-lotes | A | lista |
| ia-optimizar | La bola en el barranco | momentum, RMSprop, Adam, AdamW | A+N | lista |
| ia-ritmo | Frenar antes de aparcar | bajar α, calentamiento, coseno, recorte del gradiente | A+N | lista |
| ia-apagar | Parar a tiempo | dropout, parada temprana, aumento de datos | A | lista |
| **Bloque 2. Montar el proyecto** | | | | |
| ia-mismatch | Clava el examen y suspende en la calle | datos de otra distribución, train-dev | A | lista |
| ia-transferir | No empieces de cero | transferencia, congelar capas | A | lista |
| ia-juntas | Una red para todo | multitarea | A | lista |
| ia-extremo | ¿De un tirón o por pasos? | extremo a extremo o por piezas | A | lista |
| **Bloque 3. Máquinas que ven** | | | | |
| ia-filtro | La lupa que busca postes | convolución, filtros | A | lista |
| ia-tamanos | Que encajen las piezas | padding, stride, pooling, parámetros | A | lista |
| ia-ligera | Que quepa en el móvil | 1×1, Inception, MobileNet | A | lista |
| ia-cajas | Tres coches, nueve multas | IoU, supresión no máxima | A+N | lista |
| ia-rejilla | Mirar una sola vez | ventana deslizante, YOLO, cajas de anclaje | A | lista |
| ia-pixel | Recortar por la línea | segmentación, U-Net | A | lista |
| ia-caras | Una foto basta | one-shot, red siamesa, triplet loss | A | lista |
| ia-estilo | Píntamela a rayas | transferencia de estilo | A | lista |
| **Bloque 4. Máquinas que leen** | | | | |
| ia-memoria | ¿De quién hablábamos? | RNN, GRU, LSTM | A | lista |
| ia-voz | Oye, Lola | reconocimiento del habla, palabra clave, bidireccional | A | lista |
| ia-mapa | Rey menos hombre más mujer | embeddings, Word2Vec, GloVe, muestreo negativo, CLIP | A+N | lista |
| ia-haz | No te cases con la primera | greedy y beam search | A | lista |
| ia-bleu | La nota de la traducción | BLEU | A | lista |
| ia-atencion | ¿Qué banco? | atención, Q/K/V, varias cabezas | A | lista |
| ia-transformer | Perro muerde a hombre | posición, máscara, BERT y GPT, ViT | A+N | lista |
| **Bloque 5. Recomendadores** | | | | |
| ia-gustos | Gente como tú | filtrado colaborativo, normalizar la media | A | lista |
| ia-frio | La clienta que acaba de entrar | arranque en frío, filtrado por contenido | A | lista |
| ia-escaparate | Un millón de canciones | retrieval y ranking, uso ético | A | lista |
| **Bloque 6. Aprender a base de premios** | | | | |
| ia-tragaperras | ¿Pruebo o me quedo? | bandidos, ε-greedy | A+N | lista |
| ia-rover | El rover se conforma con 40 | retorno, γ, política, explorar | A | lista |
| ia-qtabla | El suelo resbala | Q(s,a), Bellman, entorno aleatorio, DQN | A+N | lista |
| ia-trampa | El robot tramposo | trampas con la recompensa | N | lista |
| **Bloque 7. La IA que habla y dibuja** | | | | |
| ia-tokens | Palabras a trocitos | tokens, BPE | N | lista |
| ia-siguiente | ¿Qué palabra viene ahora? | modelo de lenguaje, temperatura, top-k, top-p | A+N | lista |
| ia-fabrica | La fábrica de asistentes | preentrenamiento, SFT, preferencias, RL verificable | N | lista |
| ia-preferencias | Tú eres el jurado | modelo de recompensa, RLHF, DPO, adulación | N | lista |
| ia-alucina | Contesta aunque no sepas | alucinaciones, premiar el «no lo sé» | N | lista |
| ia-rag | Primero busca, luego habla | RAG, trocear, búsqueda híbrida, ventana de contexto | N | lista |
| ia-agente | El becario con herramientas | agentes, herramientas, MCP, errores que se acumulan | N | lista |
| ia-adelgazar | Meterlo en el portátil | cuantización, LoRA, destilación, MoE | N | lista |
| ia-examen | El examen ya lo había visto | evaluar modelos de lenguaje, contaminación, juez | N | lista |
| ia-ruido | Un dibujo escondido en la nieve | difusión, flow matching, GAN, VAE | N | lista |
| ia-correo | El correo que da órdenes | inyección de instrucciones, permisos, ley europea | N | lista |

## Dónde está cada lámina de los apuntes

| Láminas | Lecciones |
|---|---|
| c1-01 a c1-05 | ia-neurona, ia-atras, ia-profunda, ia-lotes, ia-optimizar, ia-ritmo, ia-apagar |
| c3-02 y c3-03 | ia-mismatch, ia-transferir, ia-juntas, ia-extremo (c3-01, evaluación y nivel humano, va en el temario de ML) |
| c4-01 a c4-05 | ia-filtro, ia-tamanos, ia-ligera, ia-cajas, ia-rejilla, ia-pixel, ia-caras, ia-estilo |
| c5-01 a c5-03 | ia-memoria, ia-voz, ia-mapa, ia-haz, ia-bleu, ia-atencion, ia-transformer, ia-siguiente |
| ml-06 a ml-08 (recomendadores) | ia-gustos, ia-frio, ia-escaparate |
| ml-09 | ia-tragaperras, ia-rover, ia-qtabla, ia-trampa |

## Solo contado, sin juego propio

Salen explicados en «Más» o en el nombre, dentro de otra lección:

- DQN, memoria de repetición y actualización suave (ia-qtabla).
- Media de varias redes y varios recortes por foto (ia-transferir). Puntos de referencia de la cara (ia-rejilla).
- Inception y cuellos de botella (ia-ligera). GRU y LSTM con todas sus puertas (ia-memoria juega con una sola).
- Word2Vec, GloVe, muestreo negativo y CLIP (ia-mapa). BERT, GPT, ViT, RoPE y caché KV (ia-transformer).
- Factorización de matrices (ia-gustos) y dos torres (ia-frio).
- GAN, VAE y guía (ia-ruido). LoRA, destilación, poda y MoE (ia-adelgazar). MCP (ia-agente).

## Fuera, y por qué

- **Código de Keras y TensorFlow** (Sequential, modelo funcional, compilar): aquí se juega la idea, no se programa.
- **Los planos exactos de LeNet, AlexNet, VGG y ResNet-50** (cuántos filtros en cada capa): se juegan sus piezas, no la lista de medidas.
- **Los siete pasos clásicos de pasar voz a texto**: solo se juega la palabra clave.
- **Del doc de teoría que falta**: Muon, doble descenso, autosupervisado, redes de grafos, SAM, modelos que ven y leen, SARSA, gradiente de política y PPO, atención agrupada, Mamba. Cambian deprisa o piden mucha base. Los más jugables para una segunda tanda: doble descenso y gradiente de política.
- **Noticias de 2026**: solo entran donde cambian lo que se enseña (OWASP, ley europea, YOLO26, exámenes que premian inventar).

## Qué es de verdad y qué es inventado

Las redes, las cuentas y las simulaciones se calculan en el momento con datos pequeños inventados. Están escritas a mano, y conviene no presentarlas como medidas reales: las respuestas de ia-rag y ia-fabrica, las fiabilidades de ia-agente, las notas de ia-examen, los números de ia-correo y el mapa de ia-atencion.

