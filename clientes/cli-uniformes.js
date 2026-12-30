import {azar,rango,es,euros,suma,media,desv,op,informe} from './_comun.js';
/** K-Means. ini: posiciones de salida. Devuelve centros, grupo de cada punto y distorsión. */
function kmeans(Z,ini){let C=ini.map(i=>[...Z[i]]),g=[];for(let t=0;t<60;t++){const n=Z.map(z=>{let b=0,m=Infinity;C.forEach((c,k)=>{const d=(z[0]-c[0])**2+(z[1]-c[1])**2;if(d<m){m=d;b=k}});return b});if(t&&n.every((v,i)=>v===g[i]))break;g=n;C=C.map((c,k)=>{const I=Z.filter((_,i)=>g[i]===k);return I.length?[media(I.map(z=>z[0])),media(I.map(z=>z[1]))]:c})}
  return{C,g,J:media(Z.map((z,i)=>(z[0]-C[g[i]][0])**2+(z[1]-C[g[i]][1])**2))}}
export default {
  id:'cli-uniformes',tipo:'cliente',titulo:'A nadie le queda bien el uniforme',sector:'Textil',nivel:2,
  negocio:'Talleres Hilo',edificio:'taller',sintoma:'quejas',
  persona:{nombre:'Fermín',cargo:'dueño del taller de costura',aspecto:{canas:true,gafas:true}},
  gancho:['Un hotel me ha encargado 400 uniformes.','A unos les arrastra el pantalón y a otros les revienta el botón.','¿Cuántas tallas hago, y de qué medidas?'],
  problema:'Cada talla nueva exige cortar un patrón, y eso cuesta. Cada empleado que no encaja en su talla necesita arreglos, y eso también. No hay ninguna columna que diga qué talla es cada uno.',
  objetivo:'Que patrones y arreglos juntos cuesten como mucho un 8 % más que el mejor reparto posible',
  lecciones:['ml-kmeans','ml-normalizar'],pago:1100,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){const u=azar(s+300),caro=s%2===0,T=[[1.6,84],[1.63,108],[1.86,92],[1.84,120]],G=rango(400,()=>{const t=u.elige(T);return[+(t[0]+u.normal()*.035).toFixed(2),Math.round(t[1]+u.normal()*4)]}).sort((a,b)=>a[0]-b[0]);
    return{G,caro,patron:caro?1500:140,cm:3,semilla:s}},
  muestra:D=>({columnas:['altura (m)','pecho (cm)'],filas:[3,90,180,270,390].map(i=>[es(D.G[i][0],2),D.G[i][1]])}),
  pruebas:[
    {id:'dibujo',titulo:'Dibujar a los 400 empleados',coste:0,hacer:D=>({texto:'Se ven cuatro montones, aunque dentro de cada uno también hay diferencias. Ojo a las unidades: la altura va en metros y el pecho, en centímetros.',vistas:[{tipo:'puntos',titulo:'Los empleados',x:'altura (m)',y:'pecho (cm)',series:[{nombre:'Empleado',rol:'neutro',puntos:D.G}]}]})},
    {id:'costes',titulo:'Preguntar precios',coste:75,hacer:D=>({texto:`Cada patrón cuesta ${euros(D.patron)}. Arreglar un uniforme cuesta ${D.cm} € por cada centímetro que no encaja, de alto o de ancho.${D.caro?' Los patrones se encargan fuera y salen carísimos.':' Los patrones se cortan en casa con láser y salen baratos.'}`,vistas:[]})},
    {id:'codo',titulo:'Probar de 2 a 12 tallas y medir',coste:100,hacer:D=>({texto:'Con más tallas, cada uno queda más cerca de la suya. Hasta cuatro mejora muchísimo; a partir de ahí, poco a poco. Cuánto merece la pena seguir depende de lo que cueste un patrón.',vistas:[{tipo:'lineas',titulo:'Centímetros que sobran o faltan de media',x:'tallas',y:'cm',series:[{nombre:'Desajuste',rol:'modelo',puntos:rango(11,i=>[i+2,arreglo(D,reparte(D,'z',i+2,'sorteo'))/D.G.length/D.cm])}]}]})}],
  decisiones:[
    {id:'escala',titulo:'Igualas las escalas',inicial:'no',opciones:[op('no','No: metros y centímetros tal cual'),op('z','Sí, las dos pesan parecido')]},
    {id:'k',titulo:'Cuántas tallas',inicial:2,opciones:[2,3,4,12,25,40].map(v=>op(v,String(v)))},
    {id:'salida',titulo:'Desde dónde empieza a buscar',inicial:'primeros',opciones:[op('primeros','Desde los primeros de la lista, siempre igual'),op('sorteo','Desde 20 sorteos, y quedarse con el mejor')]}],
  probar(D,c){
    const r=informe(),coste=q=>q.k*D.patron+arreglo(D,q),q={...reparte(D,c.escala,c.k,c.salida),k:c.k},v=coste(q);
    const mejor=Math.min(...[2,3,4,5,6,8,12,16,20,25,30,40].map(k=>coste({...reparte(D,'z',k,'sorteo'),k}))),ok=v<=1.08*mejor;
    r.mide('Patrones y arreglos',euros(v),`${euros(1.08*mejor)} o menos`,ok);
    r.nota(`${c.k} patrones: ${euros(c.k*D.patron)}. Arreglos: ${euros(arreglo(D,q))}, ${es(arreglo(D,q)/D.G.length/D.cm,1)} cm por persona.`,'ml-kmeans');
    r.ve({tipo:'puntos',titulo:'Las tallas que salen',x:'altura (m)',y:'pecho (cm)',series:[{nombre:'Empleado',rol:'neutro',puntos:D.G},{nombre:'Talla',rol:'alerta',puntos:q.T}]});
    if(!ok){
      if(c.escala==='no')r.mal('Entre dos personas hay 0,2 metros de altura y 30 centímetros de pecho. Para el programa, 0,2 no es nada: ha agrupado solo por el pecho.','ml-normalizar');
      if(c.salida==='primeros'&&c.escala==='z')r.mal('Todas las tallas empezaron entre los más bajitos y algunas se han quedado allí, repartiéndose a los mismos. Cada salida acaba en un sitio distinto.','ml-kmeans');
      if(D.caro&&c.k>4)r.mal(`Cada patrón cuesta ${euros(D.patron)} y ahorra mucho menos en arreglos.`,'ml-kmeans');
      if(c.k<4)r.mal(`Hay cuatro tipos de cuerpo y ${c.k} tallas. Dos montones comparten una que no le va a ninguno.`,'ml-kmeans');
      if(!D.caro&&c.k===4)r.mal(`Cuatro es donde se dobla la curva, pero aquí un patrón solo cuesta ${euros(D.patron)}. Compensa hacer más tallas.`,'ml-kmeans');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Estás cerca, pero ese número de tallas todavía no es el que menos cuesta. Compara patrones con arreglos.','ml-kmeans');
    }else r.bien(D.caro?'Cuatro tallas para cuatro tipos de cuerpo: con patrones tan caros, afinar más no compensa.':'La curva se dobla en cuatro, pero el número bueno lo pone el dinero: con patrones baratos compensan bastantes más.','ml-kmeans');
    return r.cierra(['Mira qué percha. Parecen hechos a medida.','El hotel encarga también los abrigos.'],['El botones parece que lleva la ropa de su hermano mayor.','Vuelven cajas enteras de uniformes al taller.']);
  },
  pistas:['Mira en qué unidad va cada medida.','El codo dice dónde deja de mejorar mucho. No dice cuánto cuesta un patrón.','Si todas las tallas arrancan en la misma esquina, alguna se queda atascada.'],
  fin:'Nadie te dio la respuesta correcta: los grupos los encontraste tú. Y cuántos hacer no lo decide la gráfica, sino lo que cuesta cada uno.',
  titulares:{bien:'Un hotel estrena uniformes que por fin quedan bien',mal:'Camarero tropieza con su propio pantalón en plena boda'},
  origen:['ml-06'],
  solucion:D=>({escala:'z',k:D.caro?4:12,salida:'sorteo'}),
};
function reparte(D,escala,k,salida){
  const e=escala==='z'?[0,1].map(j=>[media(D.G.map(g=>g[j])),desv(D.G.map(g=>g[j]))]):[[0,1],[0,1]],Z=D.G.map(g=>g.map((v,j)=>(v-e[j][0])/e[j][1]));let m;
  if(salida==='primeros')m=kmeans(Z,rango(k));else{const u=azar(D.semilla*31+k);rango(20,()=>{const q=kmeans(Z,u.baraja(rango(Z.length)).slice(0,k));if(!m||q.J<m.J)m=q})}
  return{...m,T:m.C.map(c=>c.map((v,j)=>v*e[j][1]+e[j][0]))};
}
function arreglo(D,q){return suma(D.G.map((g,i)=>{const t=q.T[q.g[i]];return D.cm*(100*Math.abs(g[0]-t[0])+Math.abs(g[1]-t[1]))}))}
