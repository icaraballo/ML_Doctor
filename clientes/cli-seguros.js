import {azar,rango,es,pct,media,op,informe} from './_comun.js';
/* Documentos de una aseguradora inventada. Cada apartado: código, título y frases. */
const DOCS=[
 ['Seguro de hogar',[['H-10','Fugas de agua en casa',['Cubrimos el agua que sale de tuberías rotas.','El aviso se da en 7 días como mucho.','Pagamos hasta 3.000 euros por fuga.']],['H-20','Robo en casa',['Cubrimos lo que se llevan si forzaron la puerta.','La denuncia se presenta en 2 días.','Pagamos hasta 6.000 euros.']]]],
 ['Seguro de coche',[['C-31','Coche de sustitución',['Prestamos un vehículo mientras el tuyo está en el taller.','El préstamo dura 15 días como mucho.','No se puede sacar del país.']],['C-32','Lunas del coche',['Cambiamos el parabrisas sin coste.','El aviso se da en 30 días como mucho.','Solo en talleres propios.']],['C-33','Robo del coche',['Pagamos el valor de mercado del vehículo.','La denuncia se presenta en 1 día.','Esperamos 40 días por si aparece.']]]],
 ['Seguro de viaje',[['V-50','Equipaje perdido',['Pagamos las maletas que no aparecen.','El aviso se da en 21 días como mucho.','Pagamos hasta 900 euros por persona.']],['V-51','Anulación del viaje',['Devolvemos el dinero si enfermas antes de salir.','Hace falta un justificante del médico.','El aviso se da antes de la salida.']]]],
 ['Seguro de mascotas',[['M-70','Veterinario',['Pagamos las visitas al veterinario del perro o del gato.','Hay un máximo de 600 euros al año.','Los primeros 60 días no cuentan.']],['M-71','Daños del perro',['Pagamos lo que rompa tu perro en casa ajena.','El tope es de 120.000 euros.','El aviso se da en 5 días como mucho.']]]],
];
// [pregunta, apartado, frase que la contesta] · null: no está en los documentos
const CALLE=[['se me ha roto un tubo y chorrea, cuánto tiempo tengo para avisar','H-10',1],['me han entrado ladrones en el piso, cuánto pagáis','H-20',2],['me dejáis un auto si el mío está averiado, cuántos días','C-31',1],['se me ha rajado el cristal del auto, me cuesta algo','C-32',0],['el avión perdió mi valija, cuánto pagáis','V-50',2],['me he puesto malo y no puedo irme de vacaciones, qué papel necesito','V-51',1],['mi perro ha roto un jarrón de la vecina, cuánto cubrís','M-71',1],['cuánto pagáis al año por curar al gato','M-70',1]];
const CODIGO=[['plazo de aviso en H-10','H-10',1],['tope de H-20','H-20',2],['duración de C-31','C-31',1],['plazo de aviso en C-32','C-32',1],['días de espera en C-33','C-33',2],['tope de V-50','V-50',2],['tope de M-71','M-71',1],['tope anual de M-70','M-70',1]];
const FUERA=[['cubrís la moto de agua',null],['pagáis el dentista de mi hijo',null],['tenéis seguro para drones',null],['cuánto cuesta asegurar un caballo',null]];
/* Mapa de significados hecho a mano: palabras distintas, misma idea. En la vida real lo aprende una red. */
const IDEAS=[['tiempo','plazo','días','día','duración','dura','cuántos'],['tope','máximo','euros','cuánto'],['cuesta','coste'],['justificante','papel'],['pagáis','pagamos','cubrís','cubrimos'],['tubo','tuberías','fuga','fugas','agua','chorrea'],['ladrones','robo','llevan','forzaron','entrado'],['auto','coche','vehículo'],['averiado','taller','talleres'],['cristal','lunas','parabrisas','rajado'],['valija','equipaje','maletas','avión','perdió'],['malo','enfermas','médico'],['vacaciones','viaje','salida','salir','irme'],['perro','gato','mascotas'],['curar','veterinario','visitas'],['roto','rompa','daños','rotas','jarrón'],['vecina','ajena'],['piso','casa','hogar'],['espera','esperamos'],['dejáis','prestamos','sustitución','préstamo'],['avisar','aviso'],['año','anual']];
const VAC=new Set('se me ha un y para el los la en si mi tengo de que lo al no por tu las es a he puedo qué necesito con como mucho una o hasta sin tenéis hijo está mío algo han hay tuyo tu da'.split(' '));
const trocea=t=>t.toLowerCase().replace(/[^\p{L}\d-]+/gu,' ').trim().split(' ').filter(w=>w&&!VAC.has(w)),idea=w=>IDEAS.map((l,i)=>l.includes(w)?i:-1).filter(i=>i>=0);
const APART=DOCS.flatMap(([d,A])=>A.map(([c,t,F])=>({d,c,t,F}))),NOMBRE={frase:'frases sueltas',apartado:'apartados',doc:'documentos enteros'};
function trozos(tipo){if(tipo==='frase')return APART.flatMap(a=>a.F.map((f,i)=>({txt:f,F:[{c:a.c,i,f}],tit:''})));if(tipo==='apartado')return APART.map(a=>({txt:`${a.d}. ${a.c} ${a.t}. ${a.F.join(' ')}`,F:a.F.map((f,i)=>({c:a.c,i,f})),tit:`${a.c} ${a.t}`}));
  return DOCS.map(([d,A])=>({txt:d+'. '+A.map(([c,t,F])=>`${c} ${t}. ${F.join(' ')}`).join(' '),F:A.flatMap(([c,t,F])=>F.map((f,i)=>({c,i,f}))),tit:d}))}
export default {
  id:'cli-seguros',tipo:'cliente',titulo:'El asistente se lo inventa todo',sector:'Seguros',nivel:5,
  negocio:'Seguros Lince',edificio:'oficina',sintoma:'quejas',
  persona:{nombre:'Emilio',cargo:'jefe de atención al cliente',aspecto:{pelo:'calvo',barba:true,gafas:true}},
  gancho:['El asistente prometió pagar el dentista de un niño. No vendemos eso.','Contesta siempre, y siempre segurísimo.','Las respuestas buenas están en nuestros papeles. ¿Por qué no los mira?'],
  problema:'Antes de contestar, el asistente busca trozos de los documentos y se los lee al modelo de lenguaje. Si le llegan los trozos equivocados, o ninguno sirve, contesta igual.',
  objetivo:'Contestar bien 8 de cada 10 preguntas y no inventarse nada cuando la respuesta no está',
  lecciones:['ia-rag','ia-alucina','ia-mapa'],pago:3400,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){const calle=s%2===1,u=azar(s+3100);return{calle,Q:u.baraja([...u.baraja(calle?CALLE:CODIGO).slice(0,7),...u.baraja(calle?CODIGO:CALLE).slice(0,3),...FUERA]),semilla:s}},
  muestra:()=>({columnas:['documento','apartado','frase'],filas:APART.slice(0,4).map(a=>[a.d,`${a.c} ${a.t}`,a.F[1]])}),
  pruebas:[
    {id:'chat',titulo:'Leer conversaciones',coste:0,hacer:D=>{const q=D.Q.find(q=>q[1]);return{texto:D.calle?'Escribe gente de la calle, con sus palabras. En los papeles no pone «valija» ni «auto».':'Escriben sobre todo los agentes, con códigos: H-10, M-71. No describen el problema, dan la referencia.',vistas:[{tipo:'chat',titulo:'Hoy',mensajes:[{de:'cliente',texto:q[0]},{de:'asistente',texto:'¡Claro! Tiene usted 90 días y cubrimos el cien por cien.'},{de:'cliente',texto:'pagáis el dentista de mi hijo'},{de:'asistente',texto:'¡Por supuesto! Le abonamos la factura entera.'}]}]}}},
    {id:'busca',titulo:'Mirar qué trozos encuentra',coste:100,hacer:D=>{const Q=D.Q.filter(q=>q[1]),f=b=>Q.filter(q=>encuentra(q[0],b,'apartado',1)[0]?.t.F[0].c===q[1]).length;return{texto:`He probado los buscadores con las ${Q.length} preguntas que sí tienen respuesta. Fíjate en cuántas veces el primer trozo es el bueno.`,vistas:[{tipo:'barras',titulo:'Encuentra el apartado bueno',barras:[{t:'Por palabras',v:f('palabras')},{t:'Por significado',v:f('ideas')}]}]}}},
    {id:'frases',titulo:'Leer las frases sueltas',coste:75,hacer:()=>({texto:'«El aviso se da en 7 días como mucho». ¿Aviso de qué? Suelta no se sabe. Y hay seis frases casi iguales con números distintos.',vistas:[{tipo:'texto',titulo:'Sueltas',lineas:APART.flatMap(a=>a.F).filter(f=>f.startsWith('El aviso'))}]})}],
  decisiones:[
    {id:'trozo',titulo:'Cómo partes los documentos',inicial:'doc',opciones:[op('apartado','Por apartados'),op('frase','Frase a frase'),op('doc','Cada documento, entero')]},
    {id:'busca',titulo:'Cómo busca',inicial:'palabras',opciones:[op('ambas','De las dos maneras a la vez'),op('palabras','Buscando palabras iguales'),op('ideas','Buscando un significado parecido')]},
    {id:'k',titulo:'Cuántos trozos le lee al modelo',inicial:8,opciones:[op(1,'1'),op(3,'3'),op(8,'8')]},
    {id:'regla',titulo:'Si no lo encuentra claro',inicial:'siempre',opciones:[op('muy','Que solo conteste si está segurísimo'),op('siempre','Que conteste lo que le parezca'),op('duda','Que diga que no lo sabe')]}],
  probar(D,c){
    const r=informe(),u=azar(D.semilla*13+5),res=D.Q.map(q=>({q,...contesta(q[0],c,u)})),S=res.filter(x=>x.q[1]),N=res.filter(x=>!x.q[1]),bien=S.filter(x=>x.f&&x.f.c===x.q[1]&&x.f.i===x.q[2]).length,inv=N.filter(x=>x.f).length,calla=S.filter(x=>!x.f).length,falta=S.filter(x=>!x.vio.some(f=>f.c===x.q[1]&&f.i===x.q[2])).length,a=100*bien/S.length;
    r.mide('Contesta bien lo que sí está',`${bien} de ${S.length}`,`${Math.ceil(.8*S.length)} o más`,a>=80);r.mide('Se inventa algo que no está',`${inv} de ${N.length}`,'0',inv===0);
    r.ve({tipo:'chat',titulo:'Algunas conversaciones',mensajes:[...res.filter(x=>x.q[1]).slice(0,3),...N.slice(0,1)].flatMap(x=>[{de:'cliente',texto:x.q[0]},{de:'asistente',texto:x.f?`${x.f.f} (${x.f.c})`:'No lo encuentro en nuestros documentos. Le paso con una persona.'}])});
    if(bien<S.length)r.nota(`Preguntas con respuesta en los papeles que ha fallado: ${S.length-bien}. De ellas, ${Math.min(falta,S.length-bien)} porque la frase buena ni le llegó: ahí falla la búsqueda, no el modelo.`,'ia-rag');
    if(a>=80&&!inv)r.bien('Le llega el trozo bueno, con su título, y cuando no hay trozo bueno se calla.','ia-rag');
    else{
      if(c.trozo==='doc')r.mal('Le lees documentos enteros: entre tantos plazos y tantos topes, coge el que no es.','ia-rag');
      if(c.trozo==='frase')r.mal('«El aviso se da en 7 días». Sin el título al lado, no sabe de qué aviso habla.','ia-rag');
      if(c.busca==='palabras'&&D.calle)r.mal('La gente dice «valija» y el papel, «equipaje». Buscando palabras iguales, no aparece.','ia-mapa');
      if(c.busca==='ideas'&&!D.calle)r.mal('«H-10» no se parece a nada: es un código. Buscando por significado, cualquier apartado de avisos le vale.','ia-mapa');
      if(c.busca!=='ambas'&&!r.porque.some(p=>p.tono==='mal'))r.mal('Unos escriben con sus palabras y otros con códigos. Un solo buscador deja fuera a la mitad.','ia-mapa');
      if(c.k===8)r.mal('Ocho trozos son demasiados: el bueno está, pero perdido entre siete que se le parecen.','ia-rag');
      if(c.k===1&&a<80)r.mal('Con un solo trozo, si el buscador se equivoca por poco ya no hay remedio.','ia-rag');
      if(c.regla==='siempre'&&inv)r.mal(`Le han preguntado ${N.length} cosas que no vendéis y ha contestado a ${inv}. Nadie le ha dicho que «no lo sé» también es una respuesta.`,'ia-alucina');
      if(c.regla==='muy'&&calla>1)r.mal(`Se ha callado ${calla} veces teniendo la respuesta delante. Tanta prudencia tampoco sirve.`,'ia-alucina');
      if(!r.porque.some(p=>p.tono==='mal'))r.mal('Casi. Mira qué trozo leyó en cada fallo.','ia-rag');
    }
    return r.cierra(['«No lo sé, le paso con una persona». Casi lloro de alegría.','La cola del teléfono se queda en dos personas.'],[inv?'Ahora aseguramos caballos. Me acabo de enterar.':calla>1?'Dice «no lo sé» hasta cuando le preguntan la hora.':'Ha contestado muy convencido el plazo de otro seguro.','El abogado de la empresa ya tiene mesa propia en la oficina.']);
  },
  pistas:['En cada fallo, mira si el trozo bueno le llegó o no.','¿Quién escribe: gente de la calle o agentes con códigos? ¿O los dos?','Hay preguntas sin respuesta. ¿Qué debería hacer?'],
  fin:'El modelo solo puede contestar bien si le llega el papel correcto. Primero se arregla la búsqueda, y luego se le deja decir «no lo sé».',
  titulares:{bien:'El asistente de Seguros Lince aprende a decir «no lo sé»',mal:'Seguros Lince, obligada a asegurar un caballo'},
  origen:['MD-Teoria-Que-Falta'],
  solucion:()=>({trozo:'apartado',busca:'ambas',k:3,regla:'duda'}),
};
/** Cuánto se parece un texto a la pregunta, de 0 a 1. Cada palabra cuenta si sale igual, si sale su idea o si vale cualquiera de las dos. */
function parecido(q,w,busca,peso){let s=0,m=0;const ids=new Set(w.flatMap(idea));q.forEach(x=>{const p=peso(x);m+=p;const igual=w.includes(x)?1:0,id=/\d/.test(x)?0:idea(x).some(i=>ids.has(i))?.85:0;s+=p*(busca==='palabras'?igual:busca==='ideas'?id:Math.max(igual,id))});return m?s/m:0}
/** Las palabras raras pesan más que las que salen en todas partes. */
const TODO=APART.map(a=>trocea(`${a.c} ${a.t}. ${a.F.join(' ')}`)),peso=x=>{const I=idea(x),n=TODO.filter(w=>w.includes(x)||w.some(y=>idea(y).some(i=>I.includes(i)))).length;return Math.log(1+TODO.length/(n||.6))};
function encuentra(q,busca,tipo,k){const Q=trocea(q);return trozos(tipo).map(t=>({t,p:parecido(Q,trocea(t.txt),busca,peso)})).filter(x=>x.p>0).sort((a,b)=>b.p-a.p).slice(0,k)}
/** El modelo lee los trozos y elige una frase. Cuanto más le das a leer, más se despista; y sin el título al lado no sabe de qué habla la frase. */
function contesta(q,c,u){
  const L=encuentra(q,c.busca,c.trozo,c.k),Q=trocea(q),vio=L.flatMap(x=>x.t.F),leido=vio.length+(c.trozo==='doc'?14*L.length:0),lio=.02*leido,tope=L[0]?.p||0,min=c.regla==='siempre'?0:c.regla==='duda'?.6:.93;
  if(!vio.length)return{f:c.regla==='siempre'?(a=>({c:'sin papel',i:9,f:a.F[1]}))(u.elige(APART)):null,vio};
  if(tope<min)return{f:null,vio};
  const pide=[0,1,2,3].filter(i=>Q.some(x=>idea(x).includes(i))),pregunta=pide.includes(3)?3:pide.includes(0)?0:pide.includes(2)?2:1;
  let m=null;L.forEach(x=>x.t.F.forEach(f=>{const w=trocea(f.f),s=(w.some(y=>idea(y).includes(pregunta))?.6:0)+parecido(Q,w,'ambas',peso)*.7+(c.trozo==='frase'?0:parecido(Q,TODO[APART.findIndex(a=>a.c===f.c)],'ambas',peso)*1.4)+lio*u.normal();if(!m||s>m.s)m={s,f}}));
  return{f:m.f,vio};
}
