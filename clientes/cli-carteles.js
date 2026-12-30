import {azar,rango,es,pct,media,tope,op,informe} from './_comun.js';
/* Cada cartel es un punto en un mapa de estilos. El programa arranca de ruido puro y lo va limpiando paso a paso (difusión de verdad, con la fórmula exacta). */
const TEMAS=['verano','teatro','libros'],R=.16;
const suma2=(P,x,y,a,s2)=>{let Z=0,gx=0,gy=0;const v=a*a*R*R+s2;let m=-1e9;const E=P.map(p=>-((x-a*p[0])**2+(y-a*p[1])**2)/(2*v));E.forEach(e=>{if(e>m)m=e});P.forEach((p,i)=>{const w=Math.exp(E[i]-m);Z+=w;gx+=w*(a*p[0]-x)/v;gy+=w*(a*p[1]-y)/v});return[gx/Z,gy/Z]};
/** Limpia un punto de ruido en `pasos` pasos. `guia`: cuánto se exagera lo que distingue al tema pedido de todo lo demás. */
function pinta(D,tema,pasos,guia,z){
  const A=t=>Math.cos(t*Math.PI/2),S=t=>Math.sin(t*Math.PI/2);let[x,y]=z,camino=[[x,y]];
  for(let k=0;k<pasos;k++){const t=.995*(1-k/pasos),n=Math.max(.995*(1-(k+1)/pasos),0),a=A(t),s=S(t),U=suma2(D.todos,x,y,a,s*s),C=suma2(D.C[tema],x,y,a,s*s),g=[0,1].map(i=>U[i]+guia*D.pega*(C[i]-U[i])),e=g.map(v=>-s*v),x0=[(x-s*e[0])/a,(y-s*e[1])/a].map(v=>tope(v,-6,6));x=A(n)*x0[0]+S(n)*e[0];y=A(n)*x0[1]+S(n)*e[1];camino.push([x,y])}
  return{x,y,camino}}
const cerca=(D,x,y)=>{let m=null;D.C.forEach((P,t)=>P.forEach((p,i)=>{const d=Math.hypot(x-p[0],y-p[1]);if(!m||d<m.d)m={t,i,d}}));return m};
export default {
  id:'cli-carteles',tipo:'cliente',titulo:'Todos los carteles salen iguales',sector:'Diseño e imprenta',nivel:5,
  negocio:'Imprenta Miró',edificio:'taller',sintoma:'quejas',
  persona:{nombre:'Nerea',cargo:'encargada de la imprenta',aspecto:{pelo:'rizado',gafas:false}},
  gancho:['Tengo un programa que dibuja carteles.','Le pides uno de verano y te da una mancha.','Y si le pides cuarenta, son cuarenta veces la misma mancha.'],
  problema:'El programa empieza con nieve de televisor y la va limpiando hasta que aparece un cartel. Cuántas pasadas da y cuánto caso hace al encargo lo decide quien lo configura.',
  objetivo:'40 carteles de verano nítidos, del tema pedido y variados, sin que el cliente espere más de lo prometido',
  lecciones:['ia-ruido','ia-siguiente'],pago:3200,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){const u=azar(s+3500),prisa=s%2===1,g=u()*6.28,C=TEMAS.map((_,t)=>rango(4,i=>{const a=g+t*2.094+(i-1.5)*.42,r=i%2?2.1:1.35;return[r*Math.cos(a),r*Math.sin(a)]}));return{C,todos:C.flat(),prisa,espera:prisa?6:40,pega:.6,Z:rango(40,()=>[u.normal(),u.normal()]),semilla:s}},
  muestra:D=>({columnas:['encargo','lo que salió','queja'],filas:[['verano','una mancha gris','no se ve nada'],['verano','una función de teatro','eso no era'],['verano',D.prisa?'nada todavía':'el de siempre',D.prisa?'el cliente se fue':'otra sombrilla igual']]}),
  pruebas:[
    {id:'pasos',titulo:'Ver cómo se limpia un cartel',coste:0,hacer:D=>{const lejos=z=>{const c=pinta(D,0,40,2,z).camino,f=c.at(-1);return c.map((p,i)=>[i,Math.hypot(p[0]-f[0],p[1]-f[1])])},baja=d=>d.every((p,i)=>!i||p[1]<=d[i-1][1]+1e-9),L=D.Z.map(lejos),d=L.filter(baja).sort((a,b)=>b[0][1]-a[0][1])[0]||L[0];return{texto:'Empieza siendo ruido y en cada pasada quita un poco. Al principio decide el tema; al final, los detalles.',vistas:[{tipo:'lineas',titulo:'Lejos del cartel terminado',x:'pasada',y:'distancia',series:[{nombre:'Un cartel',rol:'modelo',puntos:d}]}]}}},
    {id:'reloj',titulo:'Cronometrar en el mostrador',coste:75,hacer:D=>({texto:`Cada pasada tarda una décima de segundo. ${D.prisa?'El cliente espera de pie en el mostrador: a los 6 segundos se va.':'Los encargos se hacen por la tarde: hay 40 segundos por cartel.'}`,vistas:[]})},
    {id:'mapa',titulo:'Mirar el mapa de estilos',coste:75,hacer:D=>({texto:'Cada punto es un buen cartel de los que vio el programa. Hay cuatro estilos de verano. Fuera de los puntos solo hay manchas.',vistas:[{tipo:'puntos',titulo:'Estilos que conoce',x:'color',y:'dibujo',series:D.C.map((P,t)=>({nombre:TEMAS[t],rol:['si','alerta','neutro'][t],puntos:P}))}]})}],
  decisiones:[
    {id:'pasos',titulo:'Pasadas para limpiar el ruido',inicial:2,opciones:[op(2,'2'),op(500,'500'),op(40,'40'),op(10,'10')]},
    {id:'guia',titulo:'Cuánto caso hace al encargo',inicial:12,opciones:[op(12,'Todo lo que se pueda'),op(2,'Bastante'),op(0,'Ninguno, que se inspire')]},
    {id:'ruido',titulo:'De dónde arranca cada cartel',inicial:'mismo',opciones:[op('mismo','Siempre del mismo ruido, el que salió bien una vez'),op('nuevo','De un ruido nuevo cada vez')]}],
  probar(D,c){
    const r=informe(),K=D.Z.map((z,i)=>pinta(D,0,c.pasos,c.guia,c.ruido==='mismo'?D.Z[0]:z)),N=K.map(k=>cerca(D,k.x,k.y)),nit=100*media(N.map(n=>n.d<R*2.6?1:0)),tema=100*media(N.map(n=>n.t===0?1:0)),est=[0,1,2,3].map(i=>N.filter(n=>n.t===0&&n.d<R*2.6&&n.i===i).length),buenos=est.filter(v=>v>=3).length,t=c.pasos*.1;
    const o1=nit>=85,o2=tema>=85,o3=buenos>=3,o4=t<=D.espera;
    r.mide('Carteles nítidos',pct(nit),'85 % o más',o1);r.mide('Son de verano',pct(tema),'85 % o más',o2);r.mide('Estilos distintos',`${buenos} de 4`,'3 o más',o3);r.mide('Espera por cartel',`${es(t,t<1?1:0)} s`,`${D.espera} s o menos`,o4);
    r.ve({tipo:'puntos',titulo:'Los 40 carteles en el mapa',x:'color',y:'dibujo',series:[{nombre:'Estilos de verano',rol:'si',puntos:D.C[0]},{nombre:'Otros temas',rol:'neutro',puntos:[...D.C[1],...D.C[2]]},{nombre:'Lo que ha hecho',rol:'modelo',puntos:K.map(k=>[k.x,k.y])}]});
    if(o1&&o2&&o3&&o4)r.bien('Pasadas suficientes para que el cartel salga limpio, y un caso al encargo que no aplasta la variedad.','ia-ruido');
    else{
      if(!o1&&c.pasos<=10)r.mal(`Con ${c.pasos} pasadas da saltos enormes y se queda a medio camino entre varios carteles. Eso es la mancha.`,'ia-ruido');
      if(c.pasos===500&&!o4)r.mal('Quinientas pasadas y el resultado es casi igual que con cuarenta. El cliente se ha ido.','ia-ruido');
      if(c.guia===0)r.mal('Sin hacer caso al encargo, pinta lo que le apetece: verano, teatro o libros.','ia-ruido');
      if(c.guia===12)r.mal('Exagera tanto el encargo que se pasa de largo: colores quemados y formas que no existen. Hacer caso no es gritar.','ia-ruido');
      if(c.ruido==='mismo')r.mal('Si arranca del mismo ruido con el mismo encargo, sale el mismo cartel. La variedad entra por el ruido, igual que en un texto entra por el azar al elegir palabra.','ia-siguiente');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Casi. Mira cuál de las cuatro medidas se ha quedado corta.','ia-ruido');
    }
    return r.cierra(['¡Cuatro estilos y todos de verano! El alcalde quiere tres.','El paseo marítimo amanece empapelado, y nadie se queja.'],[!o1?'¿Esto es una sombrilla o un accidente?':!o2?'Le pedí verano y me ha anunciado una obra de teatro.':!o3?'Cuarenta carteles. El mismo. Cuarenta veces.':'Precioso. El cliente se fue hace media hora.','La imprenta vuelve a los carteles con rotulador.']);
  },
  pistas:['¿Cuánto espera el cliente? Cronométralo.','Más pasadas no siempre se nota. Prueba y compara.','¿De dónde sale que dos carteles sean distintos?'],
  fin:'El dibujo se saca del ruido poco a poco. Muy pocas pasadas dejan una mancha, demasiadas solo hacen esperar, y si exageras el encargo se sale del mapa.',
  titulares:{bien:'Imprenta Miró llena la ciudad de veranos distintos',mal:'Nadie entiende el cartel de las fiestas, ni quien lo hizo'},
  origen:['MD-Teoria-Que-Falta'],
  solucion:()=>({pasos:40,guia:2,ruido:'nuevo'}),
};
