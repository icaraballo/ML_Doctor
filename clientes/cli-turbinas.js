import {azar,rango,es,pct,media,desv,op,informe,red,escalador,confusion} from './_comun.js';
const CORTE={20:7.81,100:11.34,1000:16.27,1000000:30.66}; // distancia que supera 1 de cada N días con 3 sensores
const COL=['vibración','temperatura','corriente'];
export default {
  id:'cli-turbinas',tipo:'cliente',titulo:'Se paró el molino número siete',sector:'Energía',nivel:3,
  negocio:'Viento Sur',edificio:'fabrica',sintoma:'averia',
  persona:{nombre:'Celia',cargo:'jefa del parque eólico',aspecto:{pelo:'corto',gorro:'casco'}},
  gancho:['Un molino roto son 40.000 euros.','La alarma suena cada noche por nada, y el día que se rompió no sonó.','Averías de verdad hemos tenido muy pocas.'],
  problema:'Cada molino manda tres medidas al día. Celia quiere que salte una alarma cuando algo no sea normal, sin despertar al equipo cada noche.',
  objetivo:'Un F1 de 0,80 o más: encontrar las averías sin falsas alarmas',
  lecciones:['ml-anomalias','ml-raros','bi-correlacion'],pago:1800,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+700),juntos=s%2===1;
    const bueno=()=>{const w=u.normal(),q=u.normal();return juntos?[50+8*w,60+5*(.96*w+.28*u.normal()),20+2*q]:[50+8*w,60+5*u.normal(),Math.exp(3+.75*q)]};
    const roto=()=>{const g=u()<.5?1:-1;if(juntos){const w=g*(1.1+.5*u());return[50+8*w,60-5*w*(1+.2*u()),20+2*u.normal()]}const x=bueno();x[0]=50+8*g*(4+u());x[1]=60+5*g*(2+u());return x};
    const historia=[...rango(900,()=>({x:bueno(),y:0})),...rango(8,()=>({x:roto(),y:1})),...rango(70,()=>({x:[50+60*u.normal(),60+40*u.normal(),bueno()[2]],y:0,obra:true}))];
    return{juntos,H:u.baraja(historia),N:rango(3000,i=>i<30?{x:roto(),y:1}:{x:bueno(),y:0})};
  },
  muestra:D=>({columnas:[...COL,'¿se rompió?'],filas:D.H.slice(0,5).map(f=>[...f.x.map(v=>es(v,1)),f.y?'sí':'no'])}),
  pruebas:[
    {id:'cuantas',titulo:'Contar averías',coste:0,hacer:()=>({texto:'En casi mil días hay 8 averías. También hay 70 días de obras, con los molinos abiertos, que están apuntados pero no son días normales.',vistas:[]})},
    {id:'pareja',titulo:'Dibujar la vibración contra la temperatura',coste:100,hacer:D=>({texto:D.juntos?'En los días buenos suben y bajan juntas. En las averías, una sube y la otra baja. Por separado, ninguna de las dos llama la atención.':'Van cada una por su lado. En las averías se van las dos muy arriba o muy abajo.',vistas:[{tipo:'puntos',titulo:'Días sin obras',x:'vibración',y:'temperatura',series:[{nombre:'Día bueno',rol:'neutro',puntos:D.H.filter(f=>!f.y&&!f.obra).slice(0,400).map(f=>f.x.slice(0,2))},{nombre:'Avería',rol:'alerta',puntos:D.H.filter(f=>f.y).map(f=>f.x.slice(0,2))}]}]})},
    {id:'forma',titulo:'Dibujar la corriente de los días buenos',coste:100,hacer:D=>{const v=D.H.filter(f=>!f.y&&!f.obra).map(f=>f.x[2]),b=Math.max(...v),n=12;return{texto:D.juntos?'Tiene forma de campana: casi todo en el centro.':'No es una campana. Casi todo es pequeño y hay una cola larga de días altos que son normales.',vistas:[{tipo:'barras',titulo:'Días según la corriente',barras:rango(n,i=>({t:es((i+.5)*b/n),v:v.filter(x=>Math.min(n-1,Math.floor(x/b*n))===i).length}))}]}}}],
  decisiones:[
    {id:'metodo',titulo:'Cómo buscas lo raro',inicial:'sensor',opciones:[op('junta','Una campana conjunta','Mira también si las medidas van a la par'),op('sensor','Una campana por sensor','Mira cada medida por su cuenta'),op('clasifica','Entrenar un modelo con las averías que ya hubo')]},
    {id:'con',titulo:'De qué días aprende lo normal',inicial:'todo',opciones:[op('todo','De todos los días, que así hay muchos más datos'),op('buenos','Solo de los días buenos, sin obras ni averías')]},
    {id:'log',titulo:'La corriente',inicial:'no',si:c=>c.metodo!=='clasifica',opciones:[op('log','Pasarla a logaritmo'),op('no','Dejarla como viene')]},
    {id:'corte',titulo:'La alarma salta con algo que pasaría',inicial:20,si:c=>c.metodo!=='clasifica',opciones:[op(20,'1 de cada 20 días'),op(100,'1 de cada 100 días'),op(1000,'1 de cada 1.000 días'),op(1000000,'1 de cada millón de días')]}],
  probar(D,c){
    const r=informe(),H=c.con==='todo'?D.H:D.H.filter(f=>!f.y&&!f.obra);let f;
    if(c.metodo==='clasifica'){const A=c.con==='todo'?D.H:D.H.filter(v=>!v.obra),e=escalador(A.map(v=>v.x),'z'),m=red({X:A.map(v=>e(v.x)),Y:A.map(v=>v.y),alfa:.05,pasos:200});f=x=>m.f(e(x))}
    else{const t=x=>c.log==='log'?[x[0],x[1],Math.log(Math.max(.1,x[2]))]:x,X=H.map(v=>t(v.x)),mu=rango(3,j=>media(X.map(x=>x[j]))),S=rango(3,a=>rango(3,b=>a!==b&&c.metodo==='sensor'?0:media(X.map(x=>(x[a]-mu[a])*(x[b]-mu[b])))));
      const [[a,b,g],[,d,h],[,,i]]=S,det=a*(d*i-h*h)-b*(b*i-h*g)+g*(b*h-d*g),I=[[d*i-h*h,g*h-b*i,b*h-g*d],[0,a*i-g*g,b*g-a*h],[0,0,a*d-b*b]].map(q=>q.map(v=>v/det));I[1][0]=I[0][1];I[2][0]=I[0][2];I[2][1]=I[1][2];
      f=x=>{const v=t(x).map((z,j)=>z-mu[j]);let s=0;rango(3,p=>rango(3,q=>s+=v[p]*I[p][q]*v[q]));return s>CORTE[c.corte]?1:0}}
    const k=confusion(D.N.map(v=>f(v.x)),D.N.map(v=>v.y));
    r.mide('F1 en los próximos 3.000 días',es(k.F1,2),'0,80 o más',k.F1>=.8);
    r.ve({tipo:'matriz',titulo:'Las alarmas',TP:k.TP,FP:k.FP,FN:k.FN,TN:k.TN,nombres:{TP:'averías que pillas',FP:'noches en vela por nada',FN:'averías que se escapan',TN:'noches tranquilas'}});
    const pinta=(t,q)=>D.N.filter(v=>v.y===t&&(f(v.x)>=.5)===q).slice(0,300).map(v=>v.x.slice(0,2));
    r.ve({tipo:'puntos',titulo:'Qué días hacen saltar la alarma',x:'vibración',y:'temperatura',series:[{nombre:'Tranquilo',rol:'neutro',puntos:pinta(0,false)},{nombre:'Falsa alarma',rol:'modelo',puntos:pinta(0,true)},{nombre:'Avería pillada',rol:'si',puntos:pinta(1,true)},{nombre:'Avería que se escapa',rol:'alerta',puntos:pinta(1,false)}]});
    if(k.F1>=.8)r.bien('No le has enseñado cómo es una avería, sino cómo es un día normal. Lo que no encaja, avisa.','ml-anomalias');
    else{
      if(c.metodo==='clasifica')r.mal('Con 8 averías no hay de dónde aprender. Es mejor aprender cómo es lo normal, que de eso sobra.','ml-raros');
      if(c.con==='todo'&&c.metodo!=='clasifica')r.mal('Ha aprendido que un día de obras es normal. Con unos límites tan anchos, casi nada le parece raro.','ml-anomalias');
      if(D.juntos&&c.metodo==='sensor')r.mal('Cada sensor por su lado parece normal. Lo raro es la pareja: mucha vibración con poca temperatura, cuando siempre van juntas.','bi-correlacion');
      if(!D.juntos&&c.log==='no'&&c.metodo!=='clasifica')r.mal('La corriente tiene una cola larga de días altos que son normales. La campana los toma por raros.','ml-anomalias');
      if(c.corte<1000)r.mal(`Con 3.000 noches por delante, «1 de cada ${c.corte}» son unas ${es(3000/c.corte)} alarmas por nada.`,'ml-anomalias');
      if(c.corte===1000000)r.mal('Pides algo tan rarísimo que la mayoría de las averías no llegan.','ml-anomalias');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Casi. La alarma todavía confunde días buenos con averías.','ml-anomalias');
    }
    return r.cierra(['Sonó a las tres. Fuimos, y el rodamiento estaba a punto de partirse.','Los molinos giran y el equipo duerme.'],[k.FP>k.FN*3?'Otra vez levantada a las tres por nada. El equipo ya apaga el móvil.':'No sonó. Y el molino siete está otra vez en el suelo.',k.FP>k.FN*3?'Nadie hace caso a la alarma.':'Una grúa carísima sube por la carretera del parque.']);
  },
  pistas:['Hay muchísimos días buenos y muy pocas averías. ¿De cuáles se puede aprender?','Dibuja las medidas de dos en dos y luego una a una.','Un día de obras no es un día normal.'],
  fin:'Cuando lo malo casi no pasa, no aprendas lo malo: aprende lo normal. Y mira cómo van las medidas juntas, no solo una a una.',
  titulares:{bien:'Viento Sur evita una avería a las tres de la mañana',mal:'El molino siete vuelve a caer y la alarma ni se entera'},
  origen:['ml-06'],
  solucion:D=>({metodo:D.juntos?'junta':'sensor',con:'buenos',log:D.juntos?'no':'log',corte:1000}),
};
