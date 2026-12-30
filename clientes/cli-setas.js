import {azar,rango,es,pct,media,op,informe,red} from './_comun.js';
const E=12;
/** Una «foto»: 12 medidas que mezclan rasgos que no se ven por separado (forma, láminas, anillo, color y postura). */
function camara(u){const M=rango(E,()=>rango(5,()=>u.normal()*.8));return(z,r=.05)=>M.map(f=>Math.tanh(f.reduce((s,v,j)=>s+v*z[j],0))+r*u.normal())}
const raro=z=>(z[0]>0)!==(z[3]>0)?1:0;
export default {
  id:'cli-setas',tipo:'cliente',titulo:'¿Esta seta se come?',sector:'Naturaleza',nivel:4,
  negocio:'Setas del Valle',edificio:'granja',sintoma:'averia',
  persona:{nombre:'Joaquín',cargo:'guía de setas',aspecto:{barba:true,gorro:'gorra'}},
  gancho:['Tengo 50 fotos de setas y muchas ganas.','Mi programa dice «comestible» a todo. A todo.','Hacer más fotos es esperar a otro otoño.'],
  problema:'Joaquín revisa en persona todas las cestas y quiere que el móvil le diga qué setas parecen tóxicas, para mirarlas primero. Con 50 fotos, una red desde cero no aprende casi nada. Hay dos redes ya entrenadas por otros que se pueden aprovechar, y también trucos para sacar más fotos de las que tiene.',
  objetivo:'Acertar el 84 % o más con setas nuevas',
  lecciones:['ia-transferir','ia-apagar','ml-gradiente'],pago:2300,intentos:3,semillas:[1,2,3,7,9,10,16],
  crear(s){
    const u=azar(s+2500),foto=camara(u),z=()=>rango(5,()=>u.normal()),clase=(z,a)=>a.reduce((s,j,i)=>s+(z[j]>0?1<<i:0),0);
    const N=rango(900,z),M=rango(400,z);
    const nat=red({X:N.map(v=>foto(v)),Y:N.map(v=>raro(v)+2*(v[1]>0?1:0)),capas:[18,12],salida:'softmax',k:4,alfa:.03,pasos:260,semilla:s});
    const mat=red({X:M.map(v=>foto(v)),Y:M.map(v=>clase(v,[2,4])),capas:[18,12],salida:'softmax',k:4,alfa:.02,pasos:220,semilla:s+1});
    const S=rango(50,()=>{const v=z();v[4]=1.2+.2*u.normal();return v}),P=rango(600,z);
    return{nat,mat,S,Y:S.map(raro),X:S.map(v=>foto(v)),P:P.map(v=>foto(v)),PY:P.map(raro),
      girar:S.flatMap(v=>rango(4,()=>foto([...v.slice(0,4),u.normal()]))),color:S.flatMap(v=>rango(4,()=>foto([v[0],v[1],v[2],u.normal(),v[4]]))),semilla:s};
  },
  muestra:D=>({columnas:['foto','medida 1','medida 2','medida 3','¿tóxica?'],filas:rango(4,i=>[i+1,...D.X[i].slice(0,3).map(v=>es(v,2)),D.Y[i]?'sí':'no'])}),
  pruebas:[
    {id:'redes',titulo:'Preguntar de qué son las redes prestadas',coste:0,hacer:()=>({texto:'Una aprendió con miles de fotos de plantas y animales: distingue formas y colores. La otra lee matrículas: distingue posturas y relieves, y el color le da igual.',vistas:[]})},
    {id:'color',titulo:'Preguntar en qué se fija Joaquín',coste:75,hacer:()=>({texto:'«En la forma y en el color, y en las dos a la vez. Una roja con sombrero plano es una cosa, y la misma en marrón, otra. Que esté de pie o tumbada da lo mismo».',vistas:[]})},
    {id:'cero',titulo:'Ver cómo va la red desde cero',coste:75,hacer:D=>{const m=red({X:D.X,Y:D.Y,capas:[18,12],alfa:.02,pasos:220,semilla:D.semilla+9}),a=(X,Y)=>100*media(X.map((x,i)=>(m.f(x)>.5?1:0)===Y[i]?1:0));return{texto:`Con sus 50 fotos acierta el ${pct(a(D.X,D.Y))}. Con fotos nuevas, el ${pct(a(D.P,D.PY))}. Se las ha aprendido de memoria.`,vistas:[]}}}],
  decisiones:[
    {id:'base',titulo:'Desde qué red empiezas',inicial:'cero',opciones:[op('nat','La de plantas y animales'),op('mat','La que lee matrículas'),op('cero','Desde cero')]},
    {id:'toca',titulo:'Qué parte entrenas',inicial:'fuerte',opciones:[op('fuerte','Toda la red a la vez, y a pasos largos'),op('ultima','Solo la última capa; el resto, congelado')]},
    {id:'mas',titulo:'De dónde sacas más fotos',inicial:'nada',opciones:[op('girar','Copias girando la seta'),op('color','Copias cambiando el color'),op('nada','De ningún sitio')]}],
  probar(D,c){
    const r=informe(),X=c.mas==='nada'?D.X:[...D.X,...D[c.mas]],Y=c.mas==='nada'?D.Y:[...D.Y,...D.Y.flatMap(y=>[y,y,y,y])],desde=c.base==='cero'?null:D[c.base],ult=c.toca==='ultima';
    const m=red({X,Y,capas:[18,12],alfa:ult?.05:.3,pasos:200,l2:.002,semilla:D.semilla+9,desde,congelar:ult?2:0}),a=(X,Y)=>100*media(X.map((x,i)=>(m.f(x)>.5?1:0)===Y[i]?1:0)),nu=a(D.P,D.PY),su=a(D.X,D.Y);
    r.mide('Acierta con setas nuevas',pct(nu),'84 % o más',nu>=84);
    r.ve({tipo:'barras',titulo:'Con sus fotos y con setas nuevas',unidad:'%',barras:[{t:'Sus 50 fotos',v:su,texto:pct(su),rol:'neutro'},{t:'Setas nuevas',v:nu,texto:pct(nu),rol:'modelo'},{t:'Tirar una moneda',v:50,texto:'50 %',rol:'neutro'}]});
    if(nu>=84)r.bien('La red prestada ya sabía mirar formas y colores. Con 50 fotos bastaba para enseñarle qué significan en una seta.','ia-transferir');
    else{
      if(c.base==='cero')r.mal(ult?'Has congelado una red que no sabe nada: sus capas siguen como el primer día.':'50 fotos no dan para aprender a mirar y, además, a distinguir setas.','ia-transferir');
      if(c.base==='mat')r.mal('La red de las matrículas nunca necesitó el color, así que no lo mira. Lo que sabe no sirve aquí.','ia-transferir');
      if(c.toca==='fuerte'&&c.base!=='cero')r.mal('Con pasos tan largos y tan pocas fotos, la red ha olvidado lo que traía aprendido.','ml-gradiente');
      if(c.mas==='color')r.mal('Al cambiar el color has cambiado la seta: ahora hay tóxicas con la etiqueta de comestible. Una copia solo vale si la respuesta sigue siendo la misma.','ia-apagar');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Casi. Todavía confunde las que se parecen mucho.','ia-transferir');
    }
    return r.cierra(['Ha dicho «que la mire Joaquín», y menos mal.','Joaquín mira primero las dudosas y la excursión come tranquila.'],[nu<65?'He preguntado por una piedra y me ha dicho que se come.':'Me señala las buenas y se calla con las malas.','El guiso de Joaquín acaba en la basura, por si acaso.']);
  },
  pistas:['Con 50 fotos no se aprende a mirar. ¿Quién sabe mirar ya algo parecido?','Si hay pocas fotos, toca lo menos posible.','Una copia vale si Joaquín diría lo mismo de ella.'],
  fin:'No hacía falta otro otoño. Una red que ya sabe mirar cosas parecidas solo necesita que le enseñes el final.',
  titulares:{bien:'El móvil avisa, Joaquín mira y la tortilla se salva',mal:'Una aplicación da por buena una piedra'},
  origen:['c3-02','c4-02'],
  solucion:()=>({base:'nat',toca:'ultima',mas:'girar'}),
};
