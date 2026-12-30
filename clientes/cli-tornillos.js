import {azar,rango,es,pct,op,informe} from './_comun.js';
const A=22,L=56,R=3,T=7,IMG=10;
const CIRCULO=rango(T,y=>rango(T,x=>Math.hypot(x-R,y-R)<=R+.2?1:0));
const FILTROS={circulo:CIRCULO,borde:rango(T,()=>rango(T,x=>x<3?-1:x>3?1:0)),media:rango(T,()=>rango(T,()=>1))};
/** Pasa el filtro por la foto a saltos de `paso`. Lo que encaja se mide de 0 a 1 (correlación; el de media, brillo medio). */
function pasa(I,f,paso){const F=FILTROS[f],D=[],n=T*T,mf=F.flat().reduce((a,b)=>a+b,0)/n,sf=Math.sqrt(F.flat().reduce((a,b)=>a+(b-mf)**2,0));
  for(let y=0;y+T<=A;y+=paso)for(let x=0;x+T<=L;x+=paso){let m=0;for(let b=0;b<T;b++)for(let a=0;a<T;a++)m+=I[y+b][x+a];m/=n;if(f==='media'){D.push({x,y,p:m});continue}
    let s=0,v=0;for(let b=0;b<T;b++)for(let a=0;a<T;a++){const d=I[y+b][x+a]-m;s+=d*(F[b][a]-mf);v+=d*d}D.push({x,y,p:v>.4?s/(Math.sqrt(v)*sf):0})}return D}
const iou=(a,b)=>{const w=T-Math.abs(a.x-b.x),h=T-Math.abs(a.y-b.y);if(w<=0||h<=0)return 0;const i=w*h;return i/(2*T*T-i)};
function limpia(D,u){const S=[...D].sort((a,b)=>b.p-a.p);if(u===null)return S;const q=[];for(const d of S)if(q.every(k=>iou(k,d)<=u))q.push(d);return q}
export default {
  id:'cli-tornillos',tipo:'cliente',titulo:'La cámara cuenta de más',sector:'Industria',nivel:4,
  negocio:'Tornillos Paz',edificio:'fabrica',sintoma:'averia',
  persona:{nombre:'Paz',cargo:'encargada de la línea',aspecto:{pelo:'corto',gorro:'casco'}},
  gancho:['Pasan 8 arandelas y la cámara cuenta 70.','Las cajas salen medio vacías porque la máquina cree que ya están llenas.','Y si no la toco, para la cinta.'],
  problema:'Una cámara mira la cinta y marca con un recuadro cada arandela que cree ver. Luego cuenta los recuadros. Hay que decidir qué busca, con cuánto detalle mira y qué hace con los recuadros repetidos.',
  objetivo:'Un F1 de 0,90 o más contando arandelas',
  lecciones:['ia-cajas','ia-filtro','ia-tamanos'],pago:2400,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+1900),juntas=s%2===1;
    const fotos=rango(IMG,()=>{const P=[],lejos=(p,d)=>P.every(q=>Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y))>=d);let n=0;
      while(P.length<8&&n++<900){const p={x:u.entero(0,L-T),y:u.entero(0,A-T)};if(!lejos(p,9))continue;P.push(p);if(juntas){const q={x:p.x+(u()<.5?4:-4),y:p.y};if(q.x>=0&&q.x<=L-T&&P.slice(0,-1).every(k=>Math.max(Math.abs(k.x-q.x),Math.abs(k.y-q.y))>=9))P.push(q)}}
      const I=rango(A,()=>rango(L,()=>.18+.09*u.normal()));P.forEach(p=>{const b=.7+.2*u();CIRCULO.forEach((f,y)=>f.forEach((v,x)=>{if(v)I[p.y+y][p.x+x]=b*(Math.hypot(x-R,y-R)>2.4?.8:1)+.05*u.normal()}))});
      rango(3,()=>{const x=u.entero(0,L-2),y=u.entero(0,A-9);rango(9,k=>{I[y+k][x]=.8;I[y+k][x+1]=.8})}); // virutas alargadas
      return{I:I.map(f=>f.map(v=>+Math.max(0,Math.min(1,v)).toFixed(2))),P}});
    return{juntas,fotos};
  },
  muestra:D=>({columnas:['foto','arandelas de verdad'],filas:D.fotos.slice(0,4).map((f,i)=>[i+1,f.P.length])}),
  pruebas:[
    {id:'foto',titulo:'Ver una foto de la cinta',coste:0,hacer:D=>({texto:D.juntas?'Muchas arandelas se montan unas sobre otras. También hay virutas alargadas.':'Las arandelas van sueltas, cada una por su lado. También hay virutas alargadas.',vistas:[{tipo:'rejilla',titulo:'La cinta',valores:D.fotos[0].I}]})},
    {id:'marcas',titulo:'Ver los recuadros de ahora',coste:75,hacer:D=>({texto:'Alrededor de cada arandela hay un montón de recuadros casi en el mismo sitio. La máquina los cuenta todos.',vistas:[{tipo:'rejilla',titulo:'Lo que marca la máquina',valores:D.fotos[0].I,cajas:pasa(D.fotos[0].I,'circulo',1).filter(d=>d.p>=.6).map(d=>({x:d.x,y:d.y,w:T,h:T,rol:'modelo'}))}]})},
    {id:'solape',titulo:'Medir cuánto se pisan dos arandelas vecinas',coste:100,hacer:D=>({texto:D.juntas?'Los recuadros de dos arandelas montadas se pisan un 27 %. Los recuadros repetidos de una misma arandela, más del 40 %.':'Los recuadros de dos arandelas distintas no se pisan nada. Los repetidos de una misma arandela, más del 40 %.',vistas:[]})}],
  decisiones:[
    {id:'filtro',titulo:'Qué busca en la foto',inicial:'media',opciones:[op('circulo','La forma de una arandela'),op('borde','Los bordes verticales'),op('media','Zonas claras')]},
    {id:'paso',titulo:'Cada cuántos píxeles mira',inicial:1,opciones:[op(8,'Cada 8','Muy rápido'),op(4,'Cada 4'),op(1,'Todos','Más lento')]},
    {id:'conf',titulo:'Marca un recuadro si está seguro al',inicial:.35,opciones:[.35,.6,.97].map(v=>op(v,pct(100*v)))},
    {id:'nms',titulo:'Si dos recuadros se pisan',inicial:'todos',opciones:[op('todos','Los deja todos'),op(.05,'Quita el peor si se pisan más de un 5 %'),op(.35,'Quita el peor si se pisan más de un 35 %'),op(.85,'Quita el peor si se pisan más de un 85 %')]}],
  probar(D,c){
    const r=informe();let TP=0,FP=0,FN=0,cuenta=0,real=0,v0;
    D.fotos.forEach((f,i)=>{const q=limpia(pasa(f.I,c.filtro,c.paso).filter(d=>d.p>=c.conf),c.nms==='todos'?null:c.nms),libre=new Set(f.P.keys()),caj=[];
      q.forEach(d=>{let m=-1,b=.49;for(const k of libre){const v=iou(d,f.P[k]);if(v>b){b=v;m=k}}if(m>=0){libre.delete(m);TP++}else FP++;caj.push({x:d.x,y:d.y,w:T,h:T,rol:m>=0?'si':'alerta'})});FN+=libre.size;cuenta+=q.length;real+=f.P.length;if(!i)v0={tipo:'rejilla',titulo:'Una foto con tus recuadros',valores:f.I,cajas:caj.slice(0,120)}});
    const P=TP/(TP+FP||1),Q=TP/(TP+FN),F=P+Q?2*P*Q/(P+Q):0,ok=F>=.9;
    r.mide('F1',es(F,2),'0,90 o más',ok);r.nota(`En ${IMG} fotos hay ${real} arandelas y la máquina cuenta ${es(cuenta)}. Se deja ${FN} y se inventa ${FP}.`,'ia-cajas');r.ve(v0);
    if(ok)r.bien(D.juntas?'Un recuadro por arandela, sin borrar a la vecina que está medio tapada.':'Un recuadro por arandela: el más seguro se queda y sus repetidos se van.','ia-cajas');
    else{
      if(c.filtro==='borde')r.mal('Los bordes verticales están en las virutas y en los lados de las arandelas. No dicen qué es una arandela.','ia-filtro');
      if(c.filtro==='media')r.mal('Una zona clara puede ser media arandela o una viruta. Busca la forma, no el brillo.','ia-filtro');
      if(c.paso===8)r.mal('Mirando cada 8 píxeles, y con arandelas de 7, muchas quedan entre dos miradas.','ia-tamanos');
      if(c.paso===4)r.mal('Cada 4 píxeles casi nunca cae centrada: el recuadro sale torcido o ni sale.','ia-tamanos');
      if(c.nms==='todos')r.mal('Cada arandela tiene varios recuadros encima y los cuentas todos.','ia-cajas');
      if(c.nms===.85)r.mal('Dos recuadros de la misma arandela rara vez se pisan más de un 85 %. Los repetidos siguen ahí.','ia-cajas');
      if(c.nms===.05&&D.juntas)r.mal('Las arandelas montadas se pisan un poco. Con un límite tan bajo, borras a la vecina.','ia-cajas');
      if(c.conf===.35)r.mal('Con un 35 % de seguridad le vale casi cualquier mancha.','ia-cajas');
      if(c.conf===.97)r.mal('Pides una seguridad que ni las arandelas limpias alcanzan.','ia-cajas');
    }
    return r.cierra(['Ocho y ocho. He contado con los dedos y cuadra.','Las cajas salen llenas y la cinta no para.'],[cuenta>real?'Dice que hay más arandelas que en toda la fábrica.':'Se le escapan delante de las narices.',cuenta>real?'Sale un palé de cajas medio vacías.':'Las cajas revientan de arandelas sin contar.']);
  },
  pistas:['Mira qué distingue una arandela de una viruta.','Varios recuadros sobre lo mismo: quédate con el más seguro.','¿Cuánto se pisan dos arandelas de verdad? ¿Y dos recuadros de la misma?'],
  fin:'Encontrar es fácil; contar una sola vez, no. El recuadro más seguro manda y borra a los que lo pisan, pero solo si lo pisan lo bastante como para ser el mismo.',
  titulares:{bien:'Tornillos Paz ya cuenta como una persona',mal:'Un cliente abre la caja y encuentra dos arandelas y mucho aire'},
  origen:['c4-01','c4-03'],
  solucion:D=>({filtro:'circulo',paso:1,conf:.6,nms:.35}),
};
