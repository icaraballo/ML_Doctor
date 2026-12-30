import {azar,rango,es,pct,media,op,informe} from './_comun.js';
const MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],DIA=['lun','mar','mié','jue','vie','sáb','dom'];
export default {
  id:'cli-periodico',tipo:'cliente',titulo:'¡Las ventas se disparan!',sector:'Prensa',nivel:1,
  negocio:'El Farol',edificio:'periodico',sintoma:'quejas',
  persona:{nombre:'Remedios',cargo:'directora de un periódico local',aspecto:{pelo:'corto',canas:true,gafas:true}},
  gancho:['Mi redactor ha sacado un gráfico espectacular.','Un lector ha escrito diciendo que es una trampa.','Y yo no sé quién tiene razón.'],
  problema:'El periódico publica cada semana un gráfico con los viajeros del autobús. Los números están bien, pero el dibujo hace creer otra cosa: sube y baja cada día y el eje no empieza donde parece.',
  objetivo:'Que en 32 de 40 ediciones el lector entienda cuánto ha cambiado en un año, con 3 puntos de error como mucho',
  lecciones:['bi-enganos','bi-movil'],pago:750,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+2300),cambio=[.02,-.03,.12,-.11][s%4]+.01*(u()-.5),y=rango(2*365,d=>{const f=d%7,anual=[0,0,2,1,1,-3,-9,-14,0,3,3,-2][Math.floor((d%365)/30.5)]||0;return 100*(1+(d>=365?cambio:0))*(1+.01*anual)*[1.08,1.1,1.1,1.09,1.12,.8,.71][f]*(1+.02*u.normal())});
    return{y,cambio:100*cambio,hoy:s%2?365+290:365+260};
  },
  muestra:D=>({columnas:['día','viajeros (miles)'],filas:rango(5,i=>[DIA[(D.hoy-5+i)%7],es(D.y[D.hoy-5+i],1)])}),
  pruebas:[
    {id:'actual',titulo:'Ver el gráfico publicado',coste:0,hacer:D=>{const v=D.y.slice(D.hoy-28,D.hoy);return{texto:`Es un serrucho: cae todos los fines de semana. Y el eje empieza en ${es(Math.min(...v)-2)}, no en 0.`,vistas:[{tipo:'lineas',titulo:'Lo que salió en portada',x:'día',y:'miles de viajeros',series:[{nombre:'Viajeros',rol:'modelo',puntos:v.map((q,i)=>[i+1,q])}]}]}}},
    {id:'ano',titulo:'Pedir los datos del año pasado',coste:50,hacer:D=>({texto:'En agosto el autobús va medio vacío todos los años, y en otoño se llena. Eso pasa siempre, vaya bien o mal.',vistas:[{tipo:'lineas',titulo:'El año pasado, media de cada mes',x:'mes',y:'miles de viajeros',ticks:MES,series:[{nombre:'Viajeros',rol:'neutro',puntos:MES.map((_,m)=>[m,media(D.y.slice(Math.round(m*30.4),Math.round((m+1)*30.4)))])}]}]})},
    {id:'lector',titulo:'Llamar al lector que se quejó',coste:50,hacer:()=>({texto:'«Yo comparo lo alta que es una barra con la otra. Si una mide el doble, entiendo que hay el doble de gente».',vistas:[]})}],
  decisiones:[
    {id:'eje',titulo:'Dónde empieza el eje',inicial:'cerca',opciones:[op('cero','En cero'),op('medio','A mitad de camino'),op('cerca','Justo debajo del valor más bajo, para que se vea la diferencia')]},
    {id:'junta',titulo:'Qué cuenta cada barra',inicial:'dia',opciones:[op('dia','Un solo día'),op('cinco','La media de cinco días seguidos'),op('siete','La media de siete días seguidos')]},
    {id:'contra',titulo:'Con qué lo comparas',inicial:'mes',opciones:[op('ano','Con la misma fecha del año pasado'),op('mes','Con la media de todo el mes anterior'),op('finde','Con el domingo pasado')]}],
  probar(D,c){
    const r=informe(),n={dia:1,cinco:5,siete:7}[c.junta],val=f=>media(D.y.slice(f-n+1,f+1));
    const sale=h=>{const antes=c.contra==='mes'?h-30:c.contra==='ano'?h-365:h-(h%7===6?7:(h%7)+1),a=val(antes),b=val(h),suelo=c.eje==='cero'?0:c.eje==='medio'?Math.min(a,b)/2:Math.min(a,b)*.97;return{a,b,suelo,ve:100*((b-suelo)/(a-suelo)-1)}};
    const E=rango(40,i=>sale(D.hoy-195+i*5)),bien=E.filter(e=>Math.abs(e.ve-D.cambio)<=3).length,{a,b,suelo,ve}=E.at(-1),va=v=>`${v>=0?'suben':'bajan'} un ${pct(Math.abs(v))}`;
    r.mide('Ediciones en las que el lector entiende bien el cambio',`${bien} de 40`,'32 de 40 o más',bien>=32);
    r.nota(`En la última, el lector cree que los viajeros ${va(ve)}. En un año, de verdad, ${va(D.cambio)}.`,'bi-enganos');
    r.ve({tipo:'barras',titulo:'Tu gráfico',unidad:'miles',desde:suelo,barras:[{t:{mes:'Hace un mes',finde:'El domingo',ano:'Hace un año'}[c.contra],v:a,texto:es(a,1),rol:'neutro'},{t:'Ahora',v:b,texto:es(b,1),rol:'modelo'}]});
    if(c.eje!=='cero')r.mal(`Al cortar el eje en ${es(suelo)}, una barra parece mucho más alta que la otra. Los números dicen ${es(100*(b/a-1),1)} % y el dibujo, ${es(ve)} %.`,'bi-enganos');
    if(c.junta==='dia')r.mal('Un día suelto depende de si llueve o es domingo. Esta semana sale una cosa y la que viene, otra.','bi-movil');
    if(c.junta==='cinco')r.mal('Un 14 de mayo cae cada año en un día distinto, y cinco días seguidos a veces pillan el fin de semana entero y a veces no. Con siete, siempre entra una semana completa.','bi-movil');
    if(c.contra==='mes')r.mal('Todos los años hay meses llenos y meses vacíos. Comparar con el mes pasado mide el calendario, no el autobús.','bi-movil');
    if(c.contra==='finde')r.mal('Los domingos casi nadie coge el autobús. Contra un domingo, cualquier cosa sube.','bi-movil');
    if(bien>=32)r.bien('Eje desde cero, semanas enteras y la misma época del año: lo que se ve es lo que hay.','bi-enganos');
    return r.cierra([Math.abs(D.cambio)<5?'Así que casi no ha cambiado nada. Menos espectacular, pero es verdad.':'Pues sí que hay noticia, pero de este tamaño y no del otro.','El lector que se quejó renueva la suscripción.'],['Me ha escrito otro lector. Y este es profesor de matemáticas.','El alcalde sale en la radio desmintiendo la portada.']);
  },
  pistas:['Mira dónde empieza el eje.','Una semana entera siempre tiene un domingo; cinco días, no.','¿Qué fechas del pasado se parecen a estas?'],
  fin:'Los números eran ciertos y el gráfico engañaba. El eje, el trozo que juntas y con qué lo comparas cambian la noticia sin tocar un solo dato.',
  titulares:{bien:'El Farol rectifica: el autobús va como siempre va',mal:'El Farol anuncia que todo el pueblo viaja en autobús a la vez'},
  origen:['biB','biI','MD-Teoria-Que-Falta'],
  solucion:()=>({eje:'cero',junta:'siete',contra:'ano'}),
};
