# Contrato: formato de lecciones y clientes

Lo que tiene que cumplir cada archivo de `temario-*/` y `clientes/` para que el juego lo monte. Se pueden añadir campos; los que hay no se cambian.

## 1. Cómo es el juego (para escribir con el tono correcto)
El jugador tiene una consultora pequeña en una calle llena de negocios. **No hay índice de temas ni «lecciones» a la vista.** Hay gente que llama con un problema.

- **Chapuza = una lección.** Alguien concreto (una panadera, un taquillero) tiene un lío pequeño. Lo arreglas tocando algo y te quedas con una **herramienta**: una carta con el nombre técnico y una frase. Dura de 1 a 2 minutos.
- **Encargo = un cliente.** Un negocio de la calle va mal y se ve (cola, local vacío, avería, quejas). Pide varias herramientas. Si te falta una, el juego te lleva a la chapuza que la da. Investigas, decides, lo pones en marcha y ves qué le pasa al negocio. El periódico lo cuenta al día siguiente.
- **Llamada rápida = repaso.** Entre encargos llama alguien y eliges qué herramienta tuya le sirve. Sale del campo `llamadas` de las lecciones.

En los textos: nada de «en esta lección», «ejercicio», «tema», «aprenderás» ni «¡muy bien!». Habla una persona con un problema, no un profesor.

## 2. Archivos
- Un archivo por lección o cliente: `<carpeta>/<id>.js`, módulo ES con `export default {…}`. Los que empiezan por `_` son ayudas compartidas (`import {…} from './_comun.js'`) y no se cargan como contenido.
- Sin librerías, sin red, sin `document.getElementById`, sin `localStorage`, sin estilos ni colores escritos a mano. Todo dentro de `el` y con `api`.
- `id` en minúsculas y guiones, único en todo el juego: `ml-…`, `ia-…`, `bi-…` y `cli-…`.
- Los números salen de un cálculo real. Azar, siempre con semilla: `api.azar(7)`.

## 3. Lección (chapuza)
```js
export default {
  id: 'ml-normalizar',
  titulo: 'Metros contra habitaciones',      // lo que ve el jugador: el lío, no el tema
  nivel: 1,                                   // 1 a 5; ordena cuándo aparece
  requisitos: ['ml-gradiente'],               // ids de lecciones; [] si ninguna
  persona: { nombre: 'Lola', oficio: 'agente inmobiliaria',
             aspecto: { pelo:'largo', gafas:true } },   // aspecto es opcional
  gancho: 'Mi programa solo mira los metros. Le da igual que el piso tenga una habitación que cinco.',  // lo dice la persona, 40 palabras máx.
  explicacion: [                              // ANTES de tocar: 1 a 3 trozos de 45 palabras máx. HTML sencillo (<b>, <sup>, <sub>)
    'Los metros van de 30 a 200. Las habitaciones, de 1 a 5. Para el modelo, el número grande pesa más.',
  ],
  reto: { texto: 'Haz que llegue al fondo en menos de 20 pasos',   // qué hay que conseguir, medible
          pista: 'Prueba primero a cambiar la escala, no el paso.' },
  montar(el, api) { /* ver §5. Llama a api.gana(texto) o api.falla(texto) */ },
  nombre: { es: 'Normalización', en: 'feature scaling',            // DESPUÉS de conseguirlo se le pone nombre
            texto: 'Has puesto todas las columnas en una escala parecida.' },
  formula: 'x′ = (x − media) / desviación',   // opcional, HTML
  mas: 'La media y la desviación se sacan solo de los datos de entrenamiento.',  // opcional, plegado
  resumen: 'Si las columnas van en escalas distintas, iguálalas antes de entrenar.',  // la frase de la carta
  llamadas: [                                 // 1 a 3. La respuesta correcta es SIEMPRE esta herramienta
    { texto: 'Mezclo sueldos en euros con años de antigüedad y el entrenamiento va dando bandazos. ¿Qué hago?',
      porque: 'Euros y años van en escalas muy distintas.' } ],
  origen: ['ml-03', 'MD-Teoria-Que-Falta'],   // de qué lámina, PDF o nota sale. No se muestra
  fuentes: ['https://…'],                     // opcional: con qué se contrastó
};
export async function prueba(t) { … }         // obligatorio, ver §6
```
Reglas de `montar`:
- Al empezar, el reto **no** está conseguido, y no se consigue pulsando lo primero que se ve.
- Cada cosa que se toca cambia algo a la vista **al momento**.
- Fallar explica por qué, con el número que ha salido: `api.falla('Se ha pasado de largo: acabó en 9,2 y el fondo está en 3.')`. Se puede fallar las veces que haga falta.
- Que no sean todas de deslizadores. Usa ordenar, clasificar, tocar el gráfico, encontrar el error, arrastrar un punto.
- Un test de opciones solo vale si antes se ha tocado o medido algo.

## 4. Cliente (encargo)
**Datos y cálculo puros, sin pantalla**. El detalle de las vistas está en `clientes/FORMATO.md`, y las pinta el juego.
```js
export default {
  id:'cli-panaderia', tipo:'cliente', titulo:'Sobran barras los martes', sector:'Alimentación', nivel:1,
  negocio:'Horno Sole',                       // letrero del edificio, 16 letras máx.
  edificio:'panaderia',                       // de la lista de abajo
  sintoma:'vacio',                            // cómo se ve hoy en la calle: 'cola' | 'vacio' | 'averia' | 'quejas'
  persona:{ nombre:'Sole', cargo:'panadera', aspecto:{ pelo:'moño', gorro:'cocina' } },
  gancho:['Cada martes tiro 60 barras.', 'Y los sábados me quedo sin nada a las once.'],   // 2 a 4 globos cortos, los dice la persona
  problema:'…', objetivo:'Tirar menos de 15 barras al día',   // medible
  lecciones:['ml-coste','ml-sobreajuste'],    // 2 a 4 ids que hacen falta DE VERDAD para acertar
  pago:900, intentos:3,                       // nivel 1: 600-1000 · 2: 1000-1500 · 3: 1500-2200 · 4: 2200-3000 · 5: 3000-4500
  crear(semilla) {…},                         // → D. La misma queja puede tener otra causa
  muestra(D) {…},                             // → {columnas, filas}
  pruebas:[{ id, titulo, coste, hacer(D){ return {texto, vistas} } }],   // investigar. Coste: 0 a 150 €; al menos una gratis
  decisiones:[{ id, titulo, opciones:[{v,t,ayuda}], inicial, si:cfg=>true }],
  probar(D,cfg) {…},                          // → {ok, medidas:[{t,valor,meta,ok}], vistas, porque:[{tono:'bien'|'mal'|'nota',texto,leccion}], cliente:'lo que dice', consecuencia:'qué pasa en el negocio'}
  fin:'Por qué ha funcionado, en dos frases.',
  titulares:{ bien:'El Horno Sole deja de tirar pan', mal:'Otra noche de barras a la basura' },   // el periódico del día siguiente
  origen:['ml-04'],
};
```
- **3 intentos.** A la primera, 3 estrellas; luego 2 y 1. Las estrellas son la reputación. Si se agotan, se va enfadado, baja la reputación y vuelve otro día con otra semilla, pagando la mitad.
- Entre todas las combinaciones, **gana como mucho 1 de cada 6**, en cualquier semilla, y ninguna decisión sobra.
- Lo que se investiga tiene que permitir deducir la respuesta. La opción correcta no puede ser siempre la más larga, la más técnica, la primera ni la que ya venía puesta.
- Dinero: caja inicial 1.000 €.

`edificio`: panaderia, tienda, restaurante, hotel, banco, oficina, fabrica, almacen, clinica, colegio, cine, estadio, granja, taller, supermercado, inmobiliaria, telefonia, ayuntamiento, periodico, aeropuerto. Para añadir otro, se dibuja en `app/dibujo.js`.
`aspecto` (opcional, también en las lecciones): `pelo` 'corto'|'largo'|'moño'|'rizado'|'calvo' · `canas` · `gafas` · `barba` · `gorro` 'cocina'|'casco'|'gorra'. Si no lo pones, sale uno a partir del nombre.

## 5. La api
**Resultado:** `api.gana(html)` · `api.falla(html)` · `api.decir(html, tipo?)` con tipo `''|'bien'|'mal'` (comentario mientras se juega).

**Controles.** Se añaden solos al final de `el`. Todos devuelven un objeto con `.el` y lo indicado:
| Llamada | Devuelve |
|---|---|
| `api.texto(el, html)` | `.poner(html)` |
| `api.deslizador(el, {etiqueta, min, max, paso, valor, formato?:v=>'', cambia:v=>{}})` | `.valor` `.poner(v)` |
| `api.opciones(el, {etiqueta, opciones:[[valor,'Texto'],…], valor?, cambia:v=>{}})` | `.valor` `.poner(v)` |
| `api.interruptor(el, {etiqueta, valor, cambia:v=>{}})` | `.valor` `.poner(v)` |
| `api.boton(el, {texto, pulsa:()=>{}, suave?})` | `.activo(bool)` `.texto(t)`. Si `pulsa` es async, se bloquea hasta que acaba |
| `api.cifras(el, [{id, etiqueta, valor, estado?}])` | `.poner(id, valor, estado?)` |
| `api.tabla(el, {columnas:[], filas:[[]], toca?:(fila,col)=>{}, marca?:(fila,col)=>'bien'\|'mal'\|'sel'\|''})` | `.poner({columnas?,filas?})` `.pintar()` |
| `api.ordenar(el, {etiqueta, elementos:[[valor,'Texto'],…], cambia:orden=>{}})` | `.orden` (lista de valores) |
| `api.clasificar(el, {fichas:[[valor,'Texto'],…], cajas:[[id,'Nombre'],…], cambia:reparto=>{}})` | `.reparto` = {valorFicha: idCaja}; `.marcar(valor,'bien'\|'mal')` |
| `api.fichas(el, {etiqueta, fichas:[[valor,'Texto'],…], varias?:true, cambia:lista=>{}})` | `.elegidas` `.marcar(valor,tipo)` |

**Gráfico SVG:** `const g = api.grafico(el, {x:[0,10], y:[0,50], ejeX:'metros', ejeY:'precio', alto?:270, titulo?})`. Todo en unidades de los datos; `c` es un nombre de color de los de abajo.
- `g.limpiar()` · `g.puntos([[x,y,c?],…], {c, r, toca?:i=>{}})` · `g.linea([[x,y],…], {c, ancho, discontinua})` · `g.area([[x,y],…],{c})` · `g.texto(x,y,'…',{c, ancla})` · `g.rect(x0,y0,x1,y1,{c, relleno})`
- `g.arrastrable(x, y, {c, r, etiqueta, mueve:(x,y)=>{}})` → `.poner(x,y)` · `g.alTocar((x,y)=>{})`
- `api.barras(el, {datos:[[etiqueta,valor,c?],…], max?, formato?, toca?:i=>{}})` → `.poner(datos)`

**Lienzo:** `api.lienzo(el, {ancho:400, alto:300, pinta(g,w,h){}, toca?:(x,y)=>{}})` → `.pintar()`. Para píxeles e imágenes.
`api.mapa(el, {x:[a,b], y:[a,b], f:([x,y])=>0..1, puntos:[[x,y,0|1],…]})` → `.poner({f?,puntos?})`. Colorea lo que contesta un modelo.

**Colores** (nombres, nunca códigos): `'a'` y `'b'` son dos clases contrarias, `'c'` `'d'` `'e'` más grupos, `'acento'`, `'bien'`, `'mal'`, `'tinta'`, `'suave'`. Para canvas: `api.color('a')` da el código, y `api.color('a', .3)` con transparencia.

**Números:** `api.num(v, decimales=1)` (coma española) · `api.euros(v)` · `api.pct(0.83)` → «83 %».
**Tiempo:** `await api.espera(ms)` · `await api.fotograma()` · `api.quieto` (pidió menos movimiento) · `api.alSalir(fn)`. Si el jugador se va, las esperas no vuelven: no hace falta controlarlo.
**Cálculo** (`api.mate`, el motor del prototipo): `media, desv, sigmoide, entropia, escalador(X,'no'|'max'|'media'|'z'), crearModelo({X,y,neuronas,act,salida,init,l2,alfa,opt,semilla}) → {paso(),predecir(x),coste(),roto()}, crearArbol(X,y,prof,esNumero), usarArbol(arbol,x), mejorCorte(X,y,esNumero), confusion(probs,ys,umbral) → {TP,FP,FN,TN,P,R,F1,fallo}, ajustarPolinomio(xs,ys,grado,lambda) → f(x)`. Y `api.azar(semilla)` → `u()` entre 0 y 1, `u.normal()`.

## 6. Probarlo
```js
export async function prueba(t) {
  await t.desliza('Paso', 0.9); await t.pulsa('Bajar');  await t.espera_falla();   // un fallo típico
  await t.elige('Escala', 'z'); await t.pulsa('Bajar');  await t.espera_gana();    // y la solución
}
```
`t`: `desliza(etiqueta, valor)`, `elige(etiqueta, valor)`, `pulsa(texto)`, `cambia(etiqueta)` (interruptor), `ordena([valores])`, `clasifica({valor:caja})`, `ficha(valor)`, `toca_celda(fila,col)`, `toca_punto(i)`, `toca_barra(i)`, `toca_grafico(x,y)`, `arrastra(etiqueta,x,y)`, `toca_lienzo(x,y)`, `espera(ms)`, `espera_gana()`, `espera_falla()`.

```
node app/probar.mjs temario-ml/ml-normalizar.js
```
Abre el archivo en un navegador de verdad a 360 px, comprueba el formato, juega `prueba` (los clientes se prueban aparte, en Node) y deja una captura en la carpeta temporal del sistema, `consultora/<id>.png`. **Un archivo cuenta como acabado cuando esto sale en verde.** Admite varios archivos o una carpeta.

## 7. Ejemplos que funcionan
`app/ejemplos/ml-ejemplo.js`. Sirve de plantilla.

## 8. Para añadir una lección o un cliente
1. Crear el archivo en su carpeta y apuntarlo en su `INDICE.md`. Los clientes solo usan ids de lecciones que existan.
2. Probarlo: lecciones, `node app/probar.mjs <archivo>`; clientes, `node clientes/_probar.mjs <id>`.
3. `npm run construir`, que coge solo todo lo que haya en las carpetas, y `npm run probar:partida`.

**No se cambian los ids**: la partida guardada los usa.
