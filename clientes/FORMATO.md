# Formato de un cliente

Cada archivo `cli-*.js` es un módulo ES con `export default {…}`, como pide CONTRATO.md §4. `_comun.js` son las piezas compartidas.

Los clientes **no tocan la pantalla**: son datos y cuentas. Así se prueban en Node y el diseño decide cómo se ven.

```js
{
 id, tipo:'cliente', titulo, sector, nivel:1..5,
 persona:{nombre,cargo}, gancho:[globos], problema, objetivo, negocio, edificio, sintoma, titulares:{bien,mal},
 lecciones:[ids], pago, intentos, origen,
 semillas:[...],                  // casos ya comprobados: coge uno al azar o por turno
 crear(semilla) → D,              // el caso. Opaco para la pantalla
 muestra(D) → {columnas,filas},   // unas filas de los datos
 pruebas:[{id,titulo,coste,hacer(D)→{texto,vistas}}],   // investigar cuesta
 decisiones:[{id,titulo,opciones:[{v,t,ayuda}],si?(cfg)→bool}], // si() dice si se enseña
 probar(D,cfg) → {ok, medidas:[{t,valor,meta,ok}], vistas, porque:[{tono,texto,leccion}], cliente, consecuencia},
 pistas:[texto, ...],             // de menos a más
 fin,                             // la moraleja, al resolverlo
 solucion(D) → cfg                // solo para las pruebas: no enseñar
}
```

`probar` es síncrono. `tono` es `bien`, `mal` o `nota`. `leccion` es un id o `null`. `valor` y `meta` ya vienen en texto.

## Vistas

Todas llevan `tipo` y `titulo`. `rol` es el papel del dato, no un color: `si`, `no`, `real`, `modelo`, `alerta`, `neutro`.

| tipo | campos |
|---|---|
| `puntos` | `x`, `y` (rótulos), `series:[{nombre,rol,puntos:[[x,y]]}]`, `lineas?` con la misma forma |
| `lineas` | `x`, `y`, `series:[{nombre,rol,puntos:[[x,y]]}]`, `ticks?:[texto]`, `marcas?:[{x,texto}]` |
| `barras` | `barras:[{t,v,texto?,rol?}]`, `unidad?`, `desde?` (dónde empieza el eje; 0 si falta) |
| `tabla` | `columnas`, `filas`, `resaltar?:[índices de fila]` |
| `matriz` | `TP,FP,FN,TN` y `nombres:{TP,FP,FN,TN}` |
| `mapa` | `x:[min,max]`, `y:[min,max]`, `ex`, `ey`, `valores` (n×n de 0 a 1, fila 0 arriba), `puntos:[[x,y,clase]]`, `nombres:[clase0,clase1]` |
| `rejilla` | `valores` (filas × columnas de 0 a 1), `cajas?:[{x,y,w,h,rol,texto?}]` en celdas |
| `texto` | `lineas:[texto]` (respetar espacios: sirve para árboles) |
| `chat` | `mensajes:[{de:'cliente'|'asistente'|'sistema',texto}]` |

## Pruebas

`node _probar.mjs` recorre todas las combinaciones de cada cliente en todas sus semillas y comprueba que la teoría gana, que lo que trae el cliente falla y que al azar normalmente no se acierta.
