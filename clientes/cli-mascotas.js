import {azar,rango,pct,media,op,informe,red,mapa} from './_comun.js';
const borde=a=>a<-2?.55-.9*(a+3):.9*Math.sin(1.7*a);
const foto=(u,movil)=>{const a=movil?-4+2*u():-2+4*u(),b=-1.6+3.2*u();let c=b>borde(a)?1:0;if(u()<.03)c=1-c;return{x:[a,b],y:c}};
const T={varianza:{n:45,capas:[24],l2:0,movil:false},distinto:{n:300,capas:[14],l2:.0005,movil:true},sesgo:{n:300,capas:[1],l2:.0005,movil:false}};
const entrena=(F,t)=>red({X:F.map(f=>f.x),Y:F.map(f=>f.y),capas:t.capas,l2:t.l2,alfa:.04,pasos:450,semilla:3});
const falla=(m,F)=>100*media(F.map(f=>(m.f(f.x)>.5?1:0)===f.y?0:1));
export default {
  id:'cli-mascotas',tipo:'cliente',titulo:'Mi gato no es un perro',sector:'Aplicaciones',nivel:3,
  negocio:'PetFoto',edificio:'oficina',sintoma:'quejas',
  persona:{nombre:'Noa',cargo:'fundadora de una app de mascotas',aspecto:{pelo:'rizado',gafas:true}},
  gancho:['En la oficina la app va perfecta.','La gente la abre y le dice que su gato es un perro.','Tengo dinero para un solo arreglo.'],
  problema:'La app aprendió con fotos sacadas de la web. La gente la usa con las fotos de su móvil. Falla demasiado, pero Noa no sabe si es por las fotos, por la red o por otra cosa.',
  objetivo:'Fallar el 9 % o menos con las fotos de la gente, y tener un examen que avise si no es así',
  lecciones:['ia-mismatch','ml-sobreajuste','ml-curvas'],pago:2000,intentos:2,semillas:[1,6,2,9,5,10,24,8,13],
  crear(s){const mal=['varianza','distinto','sesgo'][s%3],t=T[mal],u=azar(s+500),F=rango(t.n,()=>foto(u,false)),dev={web:rango(500,()=>foto(u,false)),movil:rango(700,()=>foto(u,t.movil))},m=entrena(F,t);
    return{mal,t,F,dev,masWeb:rango(350,()=>foto(u,false)),masMovil:rango(40,()=>foto(u,t.movil)),e:{train:falla(m,F),web:falla(m,dev.web),movil:falla(m,dev.movil)}}},
  muestra:D=>({columnas:['luz','orejas puntiagudas','¿gato?'],filas:D.F.slice(0,4).map(f=>[...f.x.map(v=>v.toFixed(2).replace('.',',')),f.y?'sí':'no'])}),
  pruebas:[
    {id:'movil',titulo:'Examinarla con fotos de móvil',coste:0,hacer:D=>({texto:`Falla el ${pct(D.e.movil,1)}. Una persona falla alrededor del 3 %.`,vistas:[]})},
    {id:'train',titulo:'Examinarla con las fotos con las que aprendió',coste:100,hacer:D=>({texto:`Falla el ${pct(D.e.train,1)} con las ${D.F.length} fotos que ya había visto.`,vistas:[]})},
    {id:'web',titulo:'Examinarla con fotos nuevas de la web',coste:150,hacer:D=>({texto:`Falla el ${pct(D.e.web,1)} con fotos de la web que no había visto nunca.`,vistas:[]})}],
  decisiones:[
    {id:'arreglo',titulo:'En qué gastas el dinero',inicial:'freno',opciones:[op('movil','Pedir 40 fotos de móvil a los usuarios y añadirlas'),op('web','Comprar 350 fotos más de la web'),op('tiempo','Entrenarla el triple de tiempo'),op('chica','Ponerle una red más pequeña, de una sola neurona'),op('freno','Frenarla para que no memorice','Sube la regularización'),op('grande','Ponerle una red más grande, de 24 neuronas')]},
    {id:'examen',titulo:'Con qué la examinas antes de publicar',inicial:'web',opciones:[op('movil','Fotos nuevas de móvil'),op('mezcla','Mitad web y mitad de las que ya vio'),op('web','Fotos nuevas de la web')]}],
  probar(D,c){
    const r=informe(),t={...D.t};let F=D.F;
    if(c.arreglo==='web')F=[...F,...D.masWeb];if(c.arreglo==='movil')F=[...F,...D.masMovil];if(c.arreglo==='freno')t.l2=.02;if(c.arreglo==='grande')t.capas=[24];if(c.arreglo==='chica')t.capas=[1];
    const m=red({X:F.map(f=>f.x),Y:F.map(f=>f.y),capas:t.capas,l2:t.l2,alfa:.04,pasos:c.arreglo==='tiempo'?1350:450,semilla:3});
    const real=falla(m,D.dev.movil),tr=falla(m,F),web=falla(m,D.dev.web),nota=c.examen==='movil'?falla(m,D.dev.movil.slice(0,350)):c.examen==='web'?web:(web+tr)/2;
    r.mide('Falla con las fotos de la gente',pct(real,1),'9 % o menos',real<=9);
    r.mide('Lo que decía tu examen',pct(nota,1),`a 2,5 puntos o menos de la realidad (${pct(real,1)})`,Math.abs(nota-real)<=2.5);
    const x=D.t.movil?[-4,2]:[-2,2];
    r.ve({tipo:'mapa',titulo:'Lo que contesta ahora, con fotos de la gente',x,y:[-1.6,1.6],ex:'luz',ey:'orejas',valores:mapa(m.f,x,[-1.6,1.6]),puntos:D.dev.movil.slice(0,140).map(f=>[...f.x,f.y]),nombres:['perro','gato']});
    r.ve({tipo:'barras',titulo:'Antes y después, con fotos de la gente',unidad:'%',barras:[{t:'Antes',v:D.e.movil,texto:pct(D.e.movil,1),rol:'neutro'},{t:'Ahora',v:real,texto:pct(real,1),rol:'modelo'}]});
    if(real>9){
      if(D.mal==='varianza')r.mal(`Con sus ${D.F.length} fotos fallaba el ${pct(D.e.train)} y con otras nuevas de la misma web, el ${pct(D.e.web)}. Se las sabía de memoria: le faltaban ejemplos.${c.arreglo==='freno'?' Frenarla ayuda algo, pero con tan pocas fotos no alcanza.':''}`,'ml-sobreajuste');
      if(D.mal==='distinto')r.mal(`Con fotos nuevas de la web fallaba solo el ${pct(D.e.web)}: sabía de sobra. El salto llega al cambiar a fotos de móvil, más oscuras. Le faltaba ver fotos como las de la gente.`,'ia-mismatch');
      if(D.mal==='sesgo')r.mal(`Fallaba el ${pct(D.e.train)} hasta con las fotos que ya había visto, y una persona falla el 3 %. No memoriza ni le faltan fotos: la red es demasiado simple para esa frontera con curvas.`,'ml-curvas');
    }else r.bien({varianza:'Memorizaba porque tenía pocas fotos. Con más ejemplos ha tenido que aprender de verdad.',distinto:'Sabía mirar fotos de web, pero nadie le había enseñado una de móvil. Con 40 ha bastado.',sesgo:'Fallaba hasta en casa. Necesitaba una red capaz de dibujar curvas.'}[D.mal],{varianza:'ml-sobreajuste',distinto:'ia-mismatch',sesgo:'ml-curvas'}[D.mal]);
    if(Math.abs(nota-real)>2.5)r.mal(c.examen==='mezcla'?'Le has examinado con fotos que ya conocía. Así aprueba cualquiera.':'Tu examen es de fotos de la web y la gente manda fotos de móvil. Mide otra cosa.','ia-mismatch');
    return r.cierra(['¡Acierta con el gato de mi madre, que está siempre a oscuras!','Las estrellas de la tienda de aplicaciones suben de dos a cuatro y media.'],[real<=9?'La app va bien, pero mi examen dice otra cosa. ¿Cómo me entero si se estropea?':'He gastado el dinero y sigue confundiendo a Misi con un chihuahua.',real<=9?'Noa lanza la app a ciegas.':'«Mi gato se ha ofendido», dice la reseña más votada.']);
  },
  pistas:['El mismo fallo tiene tres causas posibles. Cada examen descarta una.','¿Dónde está el salto? Entre lo visto y lo nuevo, o entre la web y el móvil.','Examínala con lo mismo que le van a mandar.'],
  fin:'La queja era la misma, pero el remedio cambia según dónde salte el fallo: ya en lo que ha visto, al pasar a fotos nuevas o al pasar a fotos de otro sitio.',
  titulares:{bien:'PetFoto ya distingue a tu gato, incluso de noche',mal:'Un gato demanda a PetFoto por llamarle perro'},
  origen:['c3-01','c3-02','MD-Casos'],
  solucion:D=>({arreglo:{varianza:'web',distinto:'movil',sesgo:'grande'}[D.mal],examen:'movil'}),
};
