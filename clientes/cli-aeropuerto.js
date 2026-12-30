import {azar,rango,es,euros,pct,media,op,red,informe} from './_comun.js';
/* Cada maleta: 5 medidas de la cámara, la compañía (0 o 1) y si es un bulto raro. Dos salidas: tren norte o tren sur. */
const TIPOS=['normal','etiqueta mojada','compañía nueva','carrito de bebé'],MAL=60,MANO=4,SEM=12,MES=1000;
const maleta=(u,k)=>{const x=rango(5,()=>u.normal()),ruido=rango(5,()=>u.normal()),z=1.4*x[0]-1.1*x[1]+.9*x[2]*(k===2?-1.6:1)+(k===2?1.5*x[3]:0)+(k===3?1.3*ruido[0]:0);return{x,y:z>0?1:0,k,ruido}};
const entra=(m,foto)=>[...m.x.map((v,i)=>v+(m.k===1?(foto?.12:2.1)*m.ruido[i]:0)),m.k===2?1:0,(m.k===2?1:0)*m.x[2],(m.k===2?1:0)*m.x[3],m.k===3?1:0];
const elige=(u,P)=>{let r=u(),k=0;while(k<3&&r>P[k])r-=P[k++];return k};
/** Coste medio por maleta: la que va al tren equivocado cuesta 60 €, la que se aparta para mirarla a mano cuesta 4 €. */
const reparte=(p,y,duda)=>Math.abs(p-.5)<duda?{e:MANO,mano:1,mal:0}:{e:(p>.5)===!!y?0:MAL,mano:0,mal:(p>.5)===!!y?0:1};
export default {
  id:'cli-aeropuerto',tipo:'cliente',titulo:'Mil maletas y ninguna en su avión',sector:'Aeropuerto',nivel:5,
  negocio:'Aeropuerto Sur',edificio:'aeropuerto',sintoma:'cola',
  persona:{nombre:'Ernesto',cargo:'director del aeropuerto',aspecto:{pelo:'canoso',barba:true}},
  gancho:['Mis maletas viajan más que yo. Y nunca al mismo sitio.','Hay un equipo entero, cinco indicadores y ninguna decisión.','Tienes dinero para un arreglo y doce semanas. Tú mandas.'],
  problema:'Una red mira cada maleta y la manda al tren norte o al sur. Equivocarse cuesta 60 € y apartarla para mirarla a mano, 4 €, aunque a mano solo da tiempo a una de cada cinco. Falta elegir qué se mide, qué se arregla, cómo se estrena y qué se vigila.',
  objetivo:'Que en doce semanas las maletas cuesten poco más de la mitad que hasta ahora',
  lecciones:['ml-errores','ml-umbral','ml-deriva','ia-mismatch'],pago:4500,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){const u=azar(s+3700),agua=s%2===1,P=agua?[.55,.33,.07,.05]:[.58,.08,.29,.05],hist=rango(700,()=>maleta(u,elige(u,agua?[.62,.33,0,.05]:[.87,.08,0,.05]))),dev=rango(700,()=>maleta(u,elige(u,P))),calle=rango(900,()=>maleta(u,elige(u,P))),extra=rango(350,()=>maleta(u,2));return{agua,P,hist,dev,calle,extra,semilla:s}},
  muestra:D=>({columnas:['maleta','tipo','la mandó al','iba al'],filas:D.dev.slice(0,4).map((m,i)=>[`n.º ${i+1}`,TIPOS[m.k],m.y?'norte':'sur',(m.k?!m.y:m.y)?'norte':'sur'])}),
  pruebas:[
    {id:'pasillo',titulo:'Pasear por las cintas',coste:0,hacer:()=>({texto:'Hay cuatro cintas. En la tercera, la cámara está colgada al revés desde la obra del verano. En el laboratorio nadie lo sabe: allí las fotos salen derechas.',vistas:[]})},
    {id:'cien',titulo:'Mirar cien fallos, uno a uno',coste:125,hacer:D=>{const R=viejo(D),F=D.dev.filter(m=>(R.f(entra(m,false))>.5?1:0)!==m.y).slice(0,100),n=[0,1,2,3].map(k=>F.filter(m=>m.k===k).length);return{texto:`He mirado ${F.length} maletas mal enviadas y he apuntado qué tenía cada una. Los carritos son los que más quejas dan, pero cuéntalos.`,vistas:[{tipo:'barras',titulo:'Qué tenían las mal enviadas',barras:TIPOS.map((t,k)=>({t,v:n[k]}))}]}}},
    {id:'agenda',titulo:'Preguntar qué cambia este trimestre',coste:75,hacer:()=>({texto:'En la semana 7 las compañías estrenan etiqueta. Es más brillante. Me lo han dicho en la cafetería, no en una reunión.',vistas:[]})}],
  decisiones:[
    {id:'medida',titulo:'Con qué número decide el equipo',inicial:'panel',opciones:[op('euros','Lo que cuesta cada maleta, en euros'),op('acierto','El porcentaje de maletas bien enviadas'),op('panel','Los cinco indicadores, uno por departamento')]},
    {id:'arreglo',titulo:'El único arreglo que cabe',inicial:'capas',opciones:[op('carritos','Una cinta aparte para los carritos de bebé'),op('foto','Segunda foto para las etiquetas mojadas'),op('datos','350 maletas de la compañía nueva, revisadas a mano'),op('capas','Una red cuatro veces más grande')]},
    {id:'estreno',titulo:'Cómo se estrena',inicial:'golpe',opciones:[op('golpe','El lunes que viene, de golpe y en las cuatro cintas a la vez'),op('lab','Seis semanas más de pruebas en el laboratorio'),op('sombra','Dos semanas sin mover maletas, y luego cinta a cinta')]},
    {id:'vigila',titulo:'Cómo te enteras si algo cambia',inicial:'quejas',opciones:[op('entradas','Comparando cada semana las fotos con las de siempre'),op('quejas','Por las quejas de los viajeros'),op('nada','No hace falta: si se ha probado bien, funciona solo')]}],
  probar(D,c){
    const r=informe(),foto=c.arreglo==='foto',ent=c.arreglo==='datos'?[...D.hist,...D.extra]:D.hist,R=(D.r||(D.r={}))[c.arreglo]||(D.r[c.arreglo]=red({X:ent.map(m=>entra(m,foto)),Y:ent.map(m=>m.y),capas:c.arreglo==='capas'?[48]:[12],act:'relu',l2:.01,alfa:.02,pasos:220,semilla:D.semilla})),f=R.f,V=viejo(D),fv=V.f;
    const carr=(m,q)=>c.arreglo==='carritos'&&m.k===3?{e:1,mano:0,mal:0}:q;
    // con cada número el equipo elige cuántas maletas dudosas aparta
    const DUDAS=[0,.05,.1,.15,.2,.25,.3,.35,.4],Q=D.dev.map(m=>[f(entra(m,foto)),m.y]),cu=d=>{const L=Q.map(([p,y])=>reparte(p,y,d));return media(L.map(q=>q.mano))>.2?1e9:media(L.map(q=>q.e))},duda=c.medida==='euros'?DUDAS.reduce((a,b)=>cu(b)<cu(a)?b:a):0;
    const mide=(g,ft,d,cam)=>media(D.calle.map((m,i)=>{const x=entra(m,ft);return(g===f?carr:(_,q)=>q)(m,reparte(g(cam(x,i)),m.y,d)).e})),normal=x=>x,reves=(x,i)=>i%4===2?x.map((v,j)=>j<2?-v:v):x,brilla=x=>x.map((v,j)=>j<5?v*.6+1.1:v);
    const viejoE=mide(fv,false,0,normal),nuevoE=mide(f,foto,duda,normal),revesE=mide(f,foto,duda,reves),brillaE=mide(f,foto,duda,brilla),empieza=c.medida==='panel'?99:c.estreno==='golpe'?1:c.estreno==='sombra'?3:7;
    const arregla=c.estreno==='sombra'?0:empieza+4,sabe=c.vigila==='entradas'?8:c.vigila==='quejas'?11:99;
    const semana=rango(SEM,i=>{const w=i+1;if(w<empieza)return viejoE*(w>=7&&w<sabe?1.25:1);let e=w<arregla?revesE:nuevoE;if(w>=7&&w<sabe)e=Math.max(brillaE,e);return e}),total=media(semana)*MES*SEM,antes=viejoE*MES*SEM,ratio=100*total/antes,ok=ratio<=55;
    r.mide('Lo que cuestan las maletas en doce semanas',euros(total),`${euros(antes*.55)} o menos`,ok);r.mide('Comparado con hasta ahora',pct(ratio),'55 % o menos',ok);
    r.ve({tipo:'lineas',titulo:'Coste por maleta, semana a semana',x:'semana',y:'euros por maleta',series:[{nombre:'Con tu plan',rol:'modelo',puntos:semana.map((e,i)=>[i+1,e])},{nombre:'Como hasta ahora',rol:'neutro',puntos:semana.map((_,i)=>[i+1,viejoE])}]});
    if(ok)r.bien('Un número para decidir, el arreglo donde había más fallos, un estreno con red y alguien mirando después.','ml-errores');
    if(c.medida==='panel')r.mal('Cinco indicadores: cuando uno sube, otro baja, y cada departamento defiende el suyo. Doce semanas de reuniones y no se ha estrenado nada.','ml-errores');
    if(c.medida==='acierto')r.mal('El porcentaje de aciertos cuenta igual una duda que un desastre. No aparta ninguna maleta, aunque mirarla cuesta 4 € y perderla, 60 €.','ml-umbral');
    if(c.medida==='euros')r.nota(duda?`Midiendo en euros, el equipo aparta las maletas dudosas y las mira a mano. Es barato comparado con perderlas.`:'Midiendo en euros, no sale a cuenta apartar ninguna.','ml-umbral');
    if(c.arreglo==='carritos')r.mal('Los carritos hacen mucho ruido y son 5 de cada 100. Casi todo lo que falla sigue fallando.','ml-errores');
    if(c.arreglo==='capas')r.mal('Una red más grande no ve mejor una etiqueta borrada ni conoce una compañía que nunca le enseñaron.','ml-errores');
    if(c.arreglo==='foto'&&!D.agua)r.mal('Etiquetas mojadas hay pocas. El montón grande de fallos es de la compañía nueva.','ml-errores');
    if(c.arreglo==='datos'&&D.agua)r.mal('Maletas de la compañía nueva hay pocas. El montón grande de fallos son las etiquetas mojadas.','ml-errores');
    if(c.medida!=='panel'){
      if(c.estreno==='golpe')r.mal('La cámara de la cinta 3 está del revés. Lo descubres con las maletas ya en el tren que no es, y tardas un mes.','ia-mismatch');
      if(c.estreno==='lab')r.mal('En el laboratorio todo sale derecho. Has perdido seis semanas y la cámara de la cinta 3 seguía del revés.','ia-mismatch');
      if(c.vigila==='nada')r.mal('En la semana 7 cambian las etiquetas y nadie se entera. Falla hasta el final.','ml-deriva');
      if(c.vigila==='quejas')r.mal('En la semana 7 cambian las etiquetas. Cuando por fin llegan las quejas, vas por la 11.','ml-deriva');
    }
    return r.cierra(['He facturado mi propia maleta. ¡Y ha llegado!','Oslo devuelve mil doscientas maletas que nunca pidió.'],[c.medida==='panel'?'Tenemos otra reunión para fijar la fecha de la reunión.':'Mi maleta está en Oslo. Yo nunca he ido a Oslo.','El aeropuerto reparte cepillos de dientes en la salida.']);
  },
  pistas:['Antes de arreglar nada, cuenta de qué son los fallos.','¿Dónde te enterarías de que una cámara está mal puesta sin perder maletas?','¿Va a ser todo igual dentro de tres meses?'],
  fin:'Medir con un solo número, contar los fallos antes de elegir, estrenar con cuidado y seguir mirando. Es menos vistoso que una red más grande y casi siempre gana.',
  titulares:{bien:'Milagro en la cinta 3: las maletas llegan con sus dueños',mal:'El Aeropuerto Sur pierde una maleta que no había salido de casa'},
  origen:['c3-01','c3-02'],
  solucion:D=>({medida:'euros',arreglo:D.agua?'foto':'datos',estreno:'sombra',vigila:'entradas'}),
};
/** La red que hay puesta hoy: entrenada solo con maletas de antes. */
function viejo(D){return D.v||(D.v=red({X:D.hist.map(m=>entra(m,false)),Y:D.hist.map(m=>m.y),capas:[12],act:'relu',l2:.01,alfa:.02,pasos:220,semilla:D.semilla}))}
