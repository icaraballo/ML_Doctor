import {azar,rango,es,euros,pct,media,op,informe} from './_comun.js';
export default {
  id:'cli-cupon',tipo:'cliente',titulo:'El cupón milagroso',sector:'Comercio electrónico',nivel:3,
  negocio:'Todo a Mano',edificio:'tienda',sintoma:'vacio',
  persona:{nombre:'Candela',cargo:'responsable de marketing',aspecto:{pelo:'largo'}},
  gancho:['Los que usan el cupón compran el doble. ¡El doble!','Quiero mandárselo al millón de clientes.','Mi socio dice que es humo.'],
  problema:'Mandar el cupón a todo el mundo cuesta un dineral. Candela necesita saber si de verdad hace que la gente compre más o si solo lo usa quien ya iba a comprar.',
  objetivo:'Una prueba que acierte 9 de cada 10 veces, tanto si el cupón funciona como si no, por 15.000 € o menos',
  lecciones:['ml-causa','bi-simpson'],pago:2000,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+1500),sirve=s%2===0,ef=sirve?EF:0; // compra en un mes: 3 % los de paso, 20 % los fieles
    const H=rango(40000,()=>{const fiel=u()<.3?1:0,cupon=u()<(fiel?.7:.12)?1:0;return{fiel,cupon,y:u()<(fiel?.2:.03)+cupon*ef?1:0}});
    return{sirve,ef,H,semilla:s};
  },
  muestra:D=>({columnas:['cliente','¿habitual?','¿usó cupón?','¿compró?'],filas:D.H.slice(0,5).map((h,i)=>[i+1,h.fiel?'sí':'no',h.cupon?'sí':'no',h.y?'sí':'no'])}),
  pruebas:[
    {id:'total',titulo:'Comparar a quien lo usó y a quien no',coste:0,hacer:D=>{const t=c=>100*media(D.H.filter(h=>h.cupon===c).map(h=>h.y));return{texto:`Con cupón compra el ${pct(t(1),1)}. Sin cupón, el ${pct(t(0),1)}.`,vistas:[{tipo:'barras',titulo:'Compran',unidad:'%',barras:[{t:'Con cupón',v:t(1),texto:pct(t(1),1)},{t:'Sin cupón',v:t(0),texto:pct(t(0),1)}]}]}}},
    {id:'partes',titulo:'Separar a los habituales de los demás',coste:100,hacer:D=>{const t=(f,c)=>100*media(D.H.filter(h=>h.fiel===f&&h.cupon===c).map(h=>h.y));return{texto:'El cupón lo usan sobre todo los habituales, que ya compraban mucho. Dentro de cada grupo, la diferencia se queda en casi nada.',vistas:[{tipo:'tabla',titulo:'Compran, por tipo de cliente',columnas:['','con cupón','sin cupón'],filas:[['Habituales',pct(t(1,1),1),pct(t(1,0),1)],['De paso',pct(t(0,1),1),pct(t(0,0),1)]]}]}}},
    {id:'precio',titulo:'Preguntar cuánto cuesta una prueba',coste:50,hacer:()=>({texto:'Cada persona que entra en la prueba sale por 0,50 €. Y si la prueba dura más de un mes, se cruza con las rebajas.',vistas:[]})}],
  decisiones:[
    {id:'como',titulo:'A quién comparas',inicial:'historia',opciones:[op('sorteo','Dos grupos hechos a suertes'),op('elige','A quien lo pida contra quien no lo pida'),op('historia','A quien ya lo usó contra quien no')]},
    {id:'n',titulo:'Cuánta gente en cada grupo',inicial:300,opciones:[op(300,'300'),op(2500,'2.500'),op(12000,'12.000'),op(40000,'40.000')]},
    {id:'para',titulo:'Cuándo paras',inicial:'ya',opciones:[op('ya','Miras cada día y paras en cuanto gane'),op('fin','El día que fijaste antes de empezar')]},
    {id:'regla',titulo:'Cuándo dices que funciona',inicial:'mas',opciones:[op('mas','Si el grupo del cupón compra más'),op('seguro','Si la diferencia no se explica por azar','Con un 95 % de confianza'),op('doble','Si compra al menos el doble')]}],
  probar(D,c){
    const r=informe(),u=azar(D.semilla+77),DIAS=14,VECES=300;
    // Mezcla de habituales en cada grupo: a suertes sale igual; si no, el del cupón se llena de habituales.
    const f1=c.como==='sorteo'?.3:.71,f0=c.como==='sorteo'?.3:.13,p0=f0*.2+(1-f0)*.03,binom=(n,p)=>Math.max(0,Math.min(n,n*p+Math.sqrt(n*p*(1-p))*u.normal()));
    const pasa=(a,b,n)=>{const x=a/n,y=b/n,d=x-y;if(c.regla==='mas')return d>0;if(c.regla==='doble')return x>=2*y;return d>1.96*Math.sqrt((x*(1-x)+y*(1-y))/n)};
    // Se monta la misma prueba 300 veces en un mundo donde el cupón no hace nada y 300 donde sí.
    const mundo=ef=>{const p1=f1*.2+(1-f1)*.03+ef,difs=[];let si=0;rango(VECES,()=>{let a=0,b=0,dice=false;const q=c.n/DIAS;for(let d=1;d<=DIAS;d++){a+=binom(q,p1);b+=binom(q,p0);if(c.para==='ya'&&pasa(a,b,q*d)){dice=true;break}if(d===DIAS)dice=pasa(a,b,c.n)}difs.push(100*(a/c.n-b/c.n));if(dice)si++});return{si:100*si/VECES,difs}};
    const nada=mundo(0),algo=mundo(EF),gasto=c.n;
    r.mide('Si el cupón no hace nada, lo descubre',pct(100-nada.si),'9 de cada 10 veces o más',nada.si<=10);
    r.mide('Si trae 2 compradores más de cada 100, lo descubre',pct(algo.si),'9 de cada 10 veces o más',algo.si>=90);
    r.mide('Cuesta',euros(gasto),'15.000 € o menos',gasto<=15000);
    if(c.para==='fin'){const L=-4,k=16,h=v=>rango(k,i=>[L+i+.5,v.filter(d=>d>=L+i&&d<L+i+1).length]);r.ve({tipo:'lineas',titulo:'Qué diferencia saldría al repetir la prueba',x:'compradores de más por cada 100',y:'veces',series:[{nombre:'Si no hace nada',rol:'neutro',puntos:h(nada.difs)},{nombre:'Si sí hace',rol:'modelo',puntos:h(algo.difs)}]})}
    r.nota(D.sirve?'Lo que pasa de verdad, y que Candela solo sabrá con una buena prueba: el cupón añade unos 2 compradores por cada 100.':'Lo que pasa de verdad, y que Candela solo sabrá con una buena prueba: el cupón no hace nada.','ml-causa');
    if(c.como!=='sorteo')r.mal(`${c.como==='elige'?'Quien pide un cupón ya tenía ganas de comprar':'Quien usó el cupón ya era cliente habitual'}. Comparas a gente distinta, no el cupón.`,c.como==='historia'?'bi-simpson':'ml-causa');
    else{
      if(c.para==='ya'&&nada.si>10)r.mal('Si miras cada día y paras cuando gana, tarde o temprano gana por casualidad.','ml-causa');
      if(c.n<12000&&c.regla!=='doble')r.mal('Con tan poca gente, la suerte pesa más que el cupón. Un efecto pequeño no se ve.','ml-causa');
      if(c.regla==='mas')r.mal('Uno de los dos grupos siempre sale por delante, aunque el cupón no haga nada. La mitad de las veces será el del cupón.','ml-causa');
      if(c.regla==='doble')r.mal('Pedir el doble deja fuera casi cualquier cosa que funcione de verdad.','ml-causa');
      if(c.n===40000)r.mal('La prueba sale más cara que el problema.','ml-causa');
    }
    if(r.medidas.every(m=>m.ok))r.bien(c.como==='sorteo'?'A suertes, los dos grupos solo se diferencian en el cupón. Así, lo que cambie es cosa suya.':'','ml-causa');else if(!r.porque.some(p=>p.tono==='mal'))r.mal('La prueba no distingue bien entre suerte y efecto.','ml-causa');
    const si=D.sirve;return r.cierra([si?'¡Funciona! Poquito, pero funciona. Ahora sé cuánto.':'Era humo. Menos mal que no se lo mandé al millón.',si?'Los cupones salen, y salen las cuentas.':'Candela gasta el dinero en envíos gratis y la tienda se llena.'],[si?'Mi socio dice que no está probado. Y tiene razón.':'Lo mandé a todos y vendo lo mismo, pero con descuento.','Montones de cupones en la papelera de la esquina.']);
  },
  pistas:['¿Quién usaba el cupón? ¿Y ya compraba antes?','Si no eliges tú quién lo recibe, elige el azar.','Decide antes de empezar cuánta gente, cuándo paras y qué te convencerá.'],
  fin:'Que dos cosas vayan juntas no dice cuál empuja a cuál. Para saberlo hay que repartir a suertes, con gente suficiente, y no parar en cuanto te guste el resultado.',
  titulares:{bien:'Todo a Mano descubre la verdad sobre su cupón',mal:'Un millón de cupones después, Todo a Mano vende lo mismo'},
  origen:['MD-Teoria-Que-Falta'],
  solucion:()=>({como:'sorteo',n:12000,para:'fin',regla:'seguro'}),
};
const EF=.022;
