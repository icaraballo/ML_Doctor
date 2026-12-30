import {azar,rango,es,euros,media,op,informe} from './_comun.js';
const N=8,LARGO=7,FR=60,FIN=N; // 8 palabras posibles en cada hueco y una señal de «fin»
const PAL=['la una esta esa aquella mi tu su','perra casa noche calle madre barca carta novia','vieja roja lenta larga perdida vacía triste blanca','cruza guarda olvida espera rompe canta pierde mira','cada otra aquella nuestra alguna toda su ninguna','tarde puerta canción ventana luna plaza sombra escalera','sola abierta dormida cerrada eterna quieta lejana rota'].map(f=>f.split(' '));
const logs=a=>{const m=Math.max(...a),s=a.reduce((t,v)=>t+Math.exp(v-m),0);return a.map(v=>v-m-Math.log(s))};
/** Probabilidades de la palabra siguiente según la anterior. */
const tabla=u=>rango(LARGO,t=>rango(t?N:1,()=>[...rango(N,()=>1.5*u.normal()),t>1?.9+.4*u.normal():-9]));
const conLog=T=>T.map(F=>F.map(logs));
function busca(P,B,norm){
  const val=c=>norm?c.p/(c.w.length+(c.fin?1:0)):c.p;let H=[{w:[],p:0}],listo=[];
  for(let t=0;t<LARGO;t++){const S=[];for(const h of H){const f=P[t][t?h.w[t-1]:0];for(let k=0;k<=N;k++){if(k===FIN&&t<2)continue;const c={w:k===FIN?h.w:[...h.w,k],p:h.p+f[k],fin:k===FIN};S.push(c)}}
    S.sort((a,b)=>b.p-a.p);H=[];for(const c of S.slice(0,B))(c.fin?listo:H).push(c);if(!H.length)break}
  return[...listo,...H].sort((a,b)=>val(b)-val(a))[0];
}
/** La mejor frase completa según una tabla, sin saltarse ninguna. */
function mejor(P){let V=P[0][0].slice(0,N).map((p,k)=>({p,w:[k]}));for(let t=1;t<LARGO;t++)V=rango(N,k=>{let b=null;for(let j=0;j<N;j++){const p=V[j].p+P[t][j][k];if(!b||p>b.p)b={p,w:[...V[j].w,k]}}return b});return V.reduce((a,b)=>b.p>a.p?b:a)}
const prob=(P,w)=>w.reduce((s,k,t)=>s+P[t][t?w[t-1]:0][k],0);
/** BLEU sencillo: palabras y parejas que coinciden con la referencia, con castigo por quedarse corto. */
function bleu(w,ref){const g=(a,n)=>rango(Math.max(0,a.length-n+1),i=>i+':'+a.slice(i,i+n).join('-')),q=n=>{const R=new Set(g(ref,n)),A=g(w,n);return A.length?A.filter(x=>R.has(x)).length/A.length:0};return Math.sqrt(q(1)*q(2))*Math.exp(Math.min(0,1-ref.length/w.length))}
const frase=w=>w.map((k,t)=>PAL[t][k]).join(' ');
export default {
  id:'cli-festival',tipo:'cliente',titulo:'Los subtítulos se comen media frase',sector:'Cine',nivel:4,
  negocio:'Cine Doré',edificio:'cine',sintoma:'quejas',
  persona:{nombre:'Hugo',cargo:'director del festival de cine',aspecto:{pelo:'largo',barba:true}},
  gancho:['El protagonista habla un minuto y el subtítulo dice «La novia triste».','El público se ríe en el entierro.','¿Es que no sabe idiomas o es que no busca bien?'],
  problema:'El programa traduce palabra a palabra y se queda con la frase que le parece más probable. A veces elige mal porque no mira bastante y a veces porque de verdad cree que lo malo es mejor. Son averías distintas.',
  objetivo:'Un BLEU de 0,60 o más, con subtítulos en medio segundo y a tiempo para el estreno',
  lecciones:['ia-haz','ia-bleu','ml-errores'],pago:2500,intentos:2,semillas:[1,2,3,4,5,6,7,8],
  crear(s){const u=azar(s+2100),malo=s%2===0,F=rango(FR,()=>{const V=tabla(u),ruido=(q)=>conLog(V.map(A=>A.map(f=>f.map(v=>v+q*u.normal())))),real=conLog(V);return{ref:mejor(real).w,hoy:ruido(malo?1.6:.06),nuevo:ruido(.06)}});return{malo,F,dias:malo?60:5}},
  muestra:D=>({columnas:['traducción humana','subtítulo del programa'],filas:D.F.slice(0,4).map(f=>[frase(f.ref),frase(busca(f.hoy,1,false).w)])}),
  pruebas:[
    {id:'quien',titulo:'Comparar lo que cree el programa con la traducción humana',coste:150,hacer:D=>{const q=D.F.map(f=>{const w=busca(f.hoy,1,false).w;return w.length<LARGO||w.every((k,i)=>k===f.ref[i])?null:prob(f.hoy,f.ref)>prob(f.hoy,w)}).filter(v=>v!==null),a=q.filter(v=>v).length;
      const m=D.F.filter(f=>mejor(f.hoy).w.join()===f.ref.join()).length;return{texto:`He cogido las frases completas en las que se equivoca. En ${a} de ${q.length}, el programa le da más probabilidad a la humana que a la suya: la buena estaba ahí y no la encontró. Y si le obligo a mirar todas las frases posibles, su favorita es la humana en ${m} de ${FR}.`,vistas:[{tipo:'barras',titulo:'Su frase favorita, mirándolas todas',barras:[{t:'Es la humana',v:m,rol:'si'},{t:'Es otra',v:FR-m,rol:'no'}]}]}}},
    {id:'cortas',titulo:'Medir lo largas que salen',coste:0,hacer:D=>{const L=media(D.F.map(f=>busca(f.hoy,1,false).w.length));return{texto:`La gente traduce con ${LARGO} palabras y el programa, con ${es(L,1)} de media. Multiplicar probabilidades siempre baja, así que cuanto antes acaba, más «probable» parece la frase.`,vistas:[]}}},
    {id:'fecha',titulo:'Preguntar por el estreno',coste:50,hacer:D=>({texto:`«Faltan ${D.dias} días». Volver a entrenar el modelo con más diálogos tarda 20.`,vistas:[]})}],
  decisiones:[
    {id:'haz',titulo:'Cuántas frases a medias va guardando',inicial:1,opciones:[op(1,'1: siempre la palabra más probable'),op(8,'8'),op(60,'60')]},
    {id:'largo',titulo:'Cómo compara frases de distinto largo',inicial:'total',opciones:[op('total','Por su probabilidad total'),op('media','Por la probabilidad media de cada palabra')]},
    {id:'modelo',titulo:'El modelo de idiomas',inicial:'dejar',opciones:[op('dejar','Dejarlo como está'),op('entrena','Entrenarlo con más diálogos, 20 días')]}],
  probar(D,c){
    const r=informe(),S=D.F.map(f=>busca(c.modelo==='entrena'?f.nuevo:f.hoy,c.haz,c.largo==='media').w),B=media(S.map((w,i)=>bleu(w,D.F[i].ref))),L=media(S.map(w=>w.length)),seg=.03*c.haz+.05,dias=c.modelo==='entrena'?20:1;
    r.mide('BLEU',es(B,2),'0,60 o más',B>=.6);r.mide('Tarda cada subtítulo',es(seg,2)+' s','0,50 s o menos',seg<=.5);r.mide('Listo en',`${dias===1?'1 día':dias+' días'}`,`${D.dias} días como mucho`,dias<=D.dias);
    r.ve({tipo:'tabla',titulo:'Cómo quedan',columnas:['traducción humana','tu subtítulo'],filas:S.slice(0,5).map((w,i)=>[frase(D.F[i].ref),frase(w)])});
    if(r.medidas.every(m=>m.ok))r.bien(D.malo?'El modelo prefería frases malas: había que enseñarle más. Y después, buscar bien.':'El modelo ya sabía. Solo había que dejarle guardar varias frases a medias antes de decidir.','ia-haz');
    if(c.haz===1&&B<.6)r.mal('Coge siempre la palabra más probable y ya no puede volver atrás. Una primera palabra buena puede llevar a una frase mala.','ia-haz');
    if(c.haz===60)r.mal('Guardar 60 frases a medias mejora muy poco y el subtítulo llega cuando ya habla otro.','ia-haz');
    if(c.largo==='total'&&L<LARGO-.3)r.mal(`Las frases salen con ${es(L,1)} palabras. Cada palabra que añade resta probabilidad, así que gana acabar pronto, y BLEU castiga lo que se queda corto.`,'ia-bleu');
    if(D.malo&&c.modelo==='dejar')r.mal('Aunque busque mejor, su frase favorita no es la buena. Esa avería está en el modelo, no en la búsqueda.','ml-errores');
    if(!D.malo&&c.modelo==='entrena')r.mal('El modelo ya prefería la frase buena. Has gastado 20 días en arreglar lo que no estaba roto y el estreno ya ha pasado.','ml-errores');
    if(!r.porque.length)r.mal('Mejora, pero no llega. Mira frase a frase dónde se separa de la humana.','ml-errores');
    return r.cierra(['He llorado donde había que llorar.','La sala aplaude de pie y nadie pregunta qué ha dicho el malo.'],[seg>.5?'El subtítulo del beso sale en la escena del divorcio.':dias>D.dias?'El estreno fue la semana pasada, amigo.':'«La novia triste». Otra vez «La novia triste».','La mitad de la sala sale a pedir que le devuelvan la entrada.']);
  },
  pistas:['¿La frase buena le parecía mejor y no la encontró, o le parecía peor?','Una probabilidad multiplicada por otra siempre baja: lo corto gana.','Si el modelo ya sabe, no lo vuelvas a entrenar.'],
  fin:'Antes de arreglar, averigua quién falla. Si el modelo prefería la frase buena y no la encontró, falla la búsqueda. Si prefería la mala, falla el modelo.',
  titulares:{bien:'El Cine Doré emociona en doce idiomas',mal:'Carcajadas en el Cine Doré durante la escena del funeral'},
  origen:['c5-02','c5-03'],
  solucion:D=>({haz:8,largo:'media',modelo:D.malo?'entrena':'dejar'}),
};
