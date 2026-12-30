import {azar,rango,es,euros,pct,suma,op,informe,escalador,red,confusion,sig} from './_comun.js';
const gen=(n,u)=>{const X=[],y=[];rango(n,()=>{const m=u.entero(1,60),v=u.entero(0,20),c=u.entero(25,70);X.push([m,v,c]);y.push(u()<sig(1.6-.05*m-.5*v+.015*c)?1:0)});return{X,y}};
export default {
  id:'cli-gimnasio',tipo:'cliente',titulo:'Se van sin decir adiós',sector:'Deporte',nivel:2,
  negocio:'Gym Titán',edificio:'estadio',sintoma:'vacio',
  persona:{nombre:'Óscar',cargo:'dueño del gimnasio',aspecto:{pelo:'corto',barba:true}},
  gancho:['Mi programa acierta casi siempre.','Pero la gente se sigue borrando y no me avisa de nadie.','Quiero saber quién se va antes de que se vaya.'],
  problema:'Óscar quiere hacer una oferta a quien esté a punto de borrarse. Se borran pocos, y tanto la oferta como perder a un socio cuestan dinero.',
  objetivo:'Ganar al menos el 94 % de lo máximo que se puede sacar con esas ofertas',
  lecciones:['ml-raros','ml-umbral','ml-logistica'],pago:1200,intentos:3,semillas:[1,2,3,8,5,10,7,14],
  crear(s){const u=azar(s+11),llamada=s%2===1;return{T:gen(1200,u),N:gen(5000,u),llamada,
    coste:llamada?4:33,vale:llamada?90:150,exito:llamada?.3:.4}},
  muestra:D=>({columnas:['meses de socio','visitas al mes','cuota','¿se borró?'],filas:rango(5,i=>[...D.T.X[i],D.T.y[i]?'sí':'no'])}),
  pruebas:[
    {id:'cuantos',titulo:'Contar cuántos se borran',coste:0,hacer:D=>{const p=100*suma(D.T.y)/D.T.y.length;return{texto:`Se borra el ${pct(p)}. Un programa que diga «nadie se va» acierta el ${pct(100-p)} de las veces y no sirve para nada.`,vistas:[]}}},
    {id:'dinero',titulo:'Preguntar cuánto cuesta cada cosa',coste:75,hacer:D=>({texto:`${D.llamada?'La oferta es una llamada':'La oferta es un mes gratis'}: cuesta ${euros(D.coste)}. Convence a ${es(D.exito*10)} de cada 10 que se iban, y cada socio que se queda deja ${euros(D.vale)}. O sea: avisar a quien se iba vale unos ${euros(D.exito*D.vale)} de media, y avisar a quien no se iba es tirar ${euros(D.coste)}.`,vistas:[]})},
    {id:'visitas',titulo:'Mirar cuánto vienen los que se borran',coste:50,hacer:D=>({texto:'Los que se borran llevaban tiempo viniendo poco. La señal existe: el modelo puede encontrarla.',vistas:[{tipo:'barras',titulo:'Se borran, según las visitas al mes',unidad:'%',barras:[[0,2],[3,5],[6,9],[10,20]].map(([a,b])=>{const I=D.T.X.map((x,i)=>i).filter(i=>D.T.X[i][1]>=a&&D.T.X[i][1]<=b),v=100*suma(I.map(i=>D.T.y[i]))/I.length;return{t:`${a} a ${b}`,v,texto:pct(v)}})}]})}],
  decisiones:[
    {id:'modelo',titulo:'Quién decide a quién avisar',inicial:'recta',opciones:[op('nadie','Nadie: dejarlo estar'),op('recta','Una regresión lineal','Da un número cualquiera'),op('logistica','Una regresión logística','Da una probabilidad de borrarse')]},
    {id:'raros',titulo:'Los que se borran son pocos',inicial:'igual',si:c=>c.modelo!=='nadie',opciones:[op('peso','Que cada uno cuente por cinco','Exagera las probabilidades'),op('igual','Que cuenten como los demás')]},
    {id:'umbral',titulo:'Avisas a partir de',inicial:.9,si:c=>c.modelo!=='nadie',opciones:[.02,.15,.35,.55,.75,.9].map(v=>op(v,pct(100*v)+' de probabilidad'))}],
  probar(D,c){
    const r=informe(),{T,N}=D,g=q=>q.TP*(D.exito*D.vale-D.coste)-q.FP*D.coste;
    const mod=(tipo,peso)=>{const e=escalador(T.X,'z'),m=red({X:T.X.map(e),Y:T.y,salida:tipo==='recta'?'lineal':'sigmoide',opt:'gd',alfa:tipo==='recta'?.2:.8,pasos:300,peso:peso?T.y.map(v=>v?5:1):null});return N.X.map(x=>m.f(e(x)))};
    const bueno=mod('logistica',false),max=Math.max(...rango(49,i=>g(confusion(bueno,N.y,(i+1)/50))));
    const p=c.modelo==='nadie'?N.y.map(()=>0):mod(c.modelo,c.raros==='peso'),q=confusion(p,N.y,c.modelo==='nadie'?2:c.umbral),v=g(q);
    r.mide('Ganas con las ofertas',euros(v),`${euros(.94*max)} o más`,v>=.94*max);
    r.nota(`De 5.000 socios: encuentras a ${q.TP} de los ${q.TP+q.FN} que se iban (recall ${pct(100*q.R)}) y aciertas en el ${pct(100*q.P)} de los avisos (precisión).`,'ml-umbral');
    r.ve({tipo:'matriz',titulo:'A quién has avisado',TP:q.TP,FP:q.FP,FN:q.FN,TN:q.TN,nombres:{TP:'se iban y avisas',FP:'ofertas tiradas',FN:'se van sin avisar',TN:'se quedan y no molestas'}});
    if(c.modelo!=='nadie')r.ve({tipo:'lineas',titulo:'Dinero según a partir de cuánto avises',x:'probabilidad mínima (%)',y:'€',series:[{nombre:'Ganancia',rol:'modelo',puntos:rango(19,i=>[5*(i+1),g(confusion(p,N.y,(i+1)/20))])}],marcas:[{x:100*c.umbral,texto:'tú'}]});
    if(c.modelo==='nadie')r.mal(`Aciertas el ${pct(100-100*q.fallo)} de las veces y no salvas a nadie. Cuando algo es raro, el porcentaje de aciertos engaña.`,'ml-raros');
    else if(v<.94*max){
      if(c.modelo==='recta')r.mal(`Una recta no da probabilidades: a algunos socios les pone un ${pct(100*Math.min(...p))} y a otros un ${pct(100*Math.max(...p))}. El corte no significa lo que crees.`,'ml-logistica');
      if(q.TP+q.FP===0)r.mal('Pides tanta seguridad que no avisas a nadie.','ml-umbral');
      else if(c.raros==='peso')r.mal(`Al contar por cinco a los que se borran, un «${es(100*c.umbral)} %» ya no es un ${es(100*c.umbral)} % de verdad: está inflado. El corte tiene que tenerlo en cuenta.`,'ml-raros');
      const m=rango(49,i=>(i+1)/50).reduce((a,b)=>g(confusion(p,N.y,b))>g(confusion(p,N.y,a))?b:a,.02);
      if(c.umbral<m)r.mal(`Avisas por poca cosa: ${q.FP} ofertas para gente que no se iba, a ${euros(D.coste)} cada una.`,'ml-umbral');
      else r.mal(`Esperas demasiado para avisar y se te escapan ${q.FN}. Aquí avisar cuesta ${euros(D.coste)} y acertar vale ${euros(D.exito*D.vale)}.`,'ml-umbral');
    }else{if(c.modelo==='recta')r.nota('Con una recta te ha salido, pero lo que da no son probabilidades y el corte lo has tenido que adivinar.','ml-logistica');r.bien(`El corte sale del dinero: compensa avisar cuando la probabilidad supera ${euros(D.coste)} entre ${euros(D.exito*D.vale)}, o sea, un ${pct(100*D.coste/(D.exito*D.vale))}.${c.raros==='peso'?' Como los raros contaban por cinco, tu corte tenía que ser más alto.':''}`,'ml-umbral')}
    return r.cierra(['Este mes han vuelto caras que daba por perdidas.','Las bicis se llenan y hay cola para la prensa.'],[c.modelo!=='nadie'&&q.FP>q.TP*4?'He regalado media empresa a gente que no pensaba irse.':'Otro que se borra. Y de este tampoco me avisaste.','Se oyen los pasos del monitor por la sala vacía.']);
  },
  pistas:['Si casi nadie se borra, acertar mucho no significa nada.','Pregunta cuánto cuesta avisar y cuánto vale acertar.','Divide lo que cuesta el aviso entre lo que ganas si acierta: ese es el corte.'],
  fin:'El modelo da probabilidades. Dónde cortar no lo dice el modelo, sino el dinero: si avisar es barato, avisa pronto; si es caro, espera a estar seguro.',
  titulares:{bien:'El Gym Titán recupera a sus socios antes de que se vayan',mal:'El monitor del Gym Titán ya entrena solo'},
  origen:['ml-03','ml-05','biL'],
  solucion:D=>({modelo:'logistica',raros:'igual',umbral:D.llamada?.15:.55}),
};
