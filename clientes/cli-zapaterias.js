import {azar,rango,es,euros,pct,suma,media,op,informe} from './_comun.js';
const T=['Lugo','Vigo','Ourense','Málaga','Cádiz','Jaén'],REG=['Norte','Norte','Norte','Sur','Sur','Sur'];
export default {
  id:'cli-zapaterias',tipo:'cliente',titulo:'Todas mis tiendas son la número uno',sector:'Moda',nivel:2,
  negocio:'Zapatos Paso',edificio:'tienda',sintoma:'quejas',
  persona:{nombre:'Amparo',cargo:'jefa de tiendas',aspecto:{pelo:'rizado'}},
  gancho:['Prometí un viaje a la mejor tienda.','El panel dice que las seis son la número uno.','Y que ganamos un margen que ni los diamantes.'],
  problema:'Las cuentas del panel salen mal en cuanto se separan por tienda. Amparo lo abre siempre con el filtro de una región puesto.',
  objetivo:'Que el puesto, el margen, la cuota y la comparación con el año pasado sean los de verdad',
  lecciones:['bi-ranking','bi-medida','bi-calculate','bi-tiempo'],pago:1300,intentos:3,semillas:[1,2,3,4,5,6],
  crear(s){
    const u=azar(s+31),V=[];T.forEach((t,k)=>{const base=u.entero(20,48),cae=u()<.5?.9:1.12;
      for(const a of[2025,2026])for(let m=1;m<=(a===2026?9:12);m++)rango(12,()=>{const v=(30+u()*u()*220)*base/30*(a===2026?cae:1);V.push({k,a,m,v,b:v*(v>120?.18:.45)*(.8+.4*u())})})});
    return{V,cuotaTotal:s%2===0,region:u.elige(['Norte','Sur'])};
  },
  muestra:D=>({columnas:['tienda','año','mes','venta','beneficio'],filas:rango(4,i=>D.V[i*50]).map(f=>[T[f.k],String(f.a),f.m,es(f.v,2),es(f.b,2)])}),
  pruebas:[
    {id:'panel',titulo:'Abrir el panel como está',coste:0,hacer:D=>({texto:`Con el filtro de la región ${D.region} puesto: todas en el puesto 1. Los datos de 2026 llegan hasta septiembre.`,vistas:[{tipo:'tabla',titulo:'El panel de Amparo',columnas:['tienda','puesto'],filas:T.filter((_,k)=>REG[k]===D.region).map(t=>[t,1])}]})},
    {id:'cuota',titulo:'Preguntar qué espera ver en la cuota',coste:75,hacer:D=>({texto:D.cuotaTotal?'«Quiero saber cuánto pesa cada tienda en toda la empresa, aunque esté mirando solo una región».':'«Si miro una región, quiero que las tiendas de esa región sumen 100».',vistas:[]})},
    {id:'margen',titulo:'Mirar cómo se calcula el margen',coste:75,hacer:D=>{const f=D.V.slice(0,3);return{texto:'Hay una columna que calcula el margen de cada venta, y el panel suma esa columna. Sumar porcentajes no da un porcentaje.',vistas:[{tipo:'tabla',titulo:'Tres ventas',columnas:['venta','beneficio','margen de la fila'],filas:f.map(x=>[es(x.v,2),es(x.b,2),pct(100*x.b/x.v)])}]}}}],
  decisiones:[
    {id:'puesto',titulo:'El puesto de cada tienda',inicial:'solo',opciones:[op('solo','RANKX(Tiendas, [Ventas])'),op('sel','RANKX(ALLSELECTED(Tiendas), [Ventas])'),op('all','RANKX(ALL(Tiendas), [Ventas])')]},
    {id:'margen',titulo:'El margen',inicial:'suma',opciones:[op('suma','SUM(Ventas[Margen de la fila])'),op('medida','DIVIDE(SUM(Ventas[Beneficio]), SUM(Ventas[Venta]))'),op('media','AVERAGEX(Ventas, Ventas[Beneficio] / Ventas[Venta])')]},
    {id:'cuota',titulo:'La cuota: [Ventas] dividido entre…',inicial:'nada',opciones:[op('all','CALCULATE([Ventas], ALL(Tiendas))'),op('nada','CALCULATE([Ventas], VALUES(Tiendas))'),op('sel','CALCULATE([Ventas], ALLSELECTED(Tiendas))')]},
    {id:'antes',titulo:'Con qué comparas 2026',inicial:'entero',opciones:[op('mes','Con los tres últimos meses de 2025'),op('entero','Con todo 2025'),op('mismo','Con los mismos meses de 2025')]}],
  probar(D,c){
    const r=informe(),v26=k=>suma(D.V.filter(f=>f.k===k&&f.a===2026).map(f=>f.v)),V=T.map((_,k)=>v26(k)),vis=rango(6).filter(k=>REG[k]===D.region);
    const puesto=(k,L)=>1+L.filter(j=>V[j]>V[k]).length,entre=L=>suma(L.map(j=>V[j])),dem=o=>k=>o==='all'?entre(rango(6)):o==='sel'?entre(vis):V[k];
    const filas=k=>D.V.filter(f=>f.k===k&&f.a===2026),margen=o=>k=>{const F=filas(k),m=F.map(f=>100*f.b/f.v);return o==='suma'?suma(m):o==='media'?media(m):100*suma(F.map(f=>f.b))/suma(F.map(f=>f.v))};
    const antes=o=>k=>{const b=suma(D.V.filter(f=>f.k===k&&f.a===2025&&(o==='entero'||(o==='mismo'?f.m<=9:f.m>=10))).map(f=>f.v));return 100*(V[k]/b-1)};
    const P=o=>k=>puesto(k,o==='solo'?[k]:o==='sel'?vis:rango(6)),bienC=D.cuotaTotal?'all':'sel',igual=(f,g,tol)=>vis.every(k=>Math.abs(f(k)-g(k))<=tol);
    // El viaje es para la mejor de toda la empresa, así que el puesto se cuenta entre las seis.
    const o1=igual(P(c.puesto),P('all'),0),o2=igual(margen(c.margen),margen('medida'),.5),o3=igual(k=>100*V[k]/dem(c.cuota)(k),k=>100*V[k]/dem(bienC)(k),.5),o4=igual(antes(c.antes),antes('mismo'),1);
    const l=f=>vis.map(f).join(' · ');
    r.mide('Puesto entre las seis',l(P(c.puesto)),l(P('all')),o1);
    r.mide('Margen',l(k=>pct(margen(c.margen)(k))),l(k=>pct(margen('medida')(k))),o2);
    r.mide('Cuota',l(k=>pct(100*V[k]/dem(c.cuota)(k))),l(k=>pct(100*V[k]/dem(bienC)(k))),o3);
    r.mide('Contra 2025',l(k=>pct(antes(c.antes)(k))),l(k=>pct(antes('mismo')(k))),o4);
    r.ve({tipo:'tabla',titulo:`Tu panel, con la región ${D.region}`,columnas:['tienda','ventas 2026','puesto','margen','cuota','contra 2025'],filas:vis.map(k=>[T[k],euros(V[k]),P(c.puesto)(k),pct(margen(c.margen)(k)),pct(100*V[k]/dem(c.cuota)(k)),pct(antes(c.antes)(k))])});
    if(c.puesto==='solo')r.mal('Cada casilla solo ve su propia tienda. Se compara consigo misma y siempre gana.','bi-ranking');
    if(c.puesto==='sel')r.mal(o1?'Cuidado: ALLSELECTED cuenta solo las tiendas de la región que tienes puesta. Hoy coincide por casualidad.':'ALLSELECTED cuenta solo las tiendas de la región que tienes puesta. El viaje es para la mejor de las seis.','bi-ranking');
    if(c.margen==='suma')r.mal('Sumar el margen de cada venta da miles por ciento. Primero se suma el dinero y luego se divide.','bi-medida');
    if(c.margen==='media')r.mal('La media de márgenes trata igual unos cordones que unas botas. Las ventas grandes, que dejan menos margen, tienen que pesar más.','bi-medida');
    if(c.cuota==='nada')r.mal('Divides cada tienda entre sí misma, así que siempre da 100 %.','bi-calculate');
    else if(!o3)r.mal(D.cuotaTotal?'ALLSELECTED divide entre lo que se ve. Amparo quería el peso en toda la empresa.':'ALL divide entre toda la empresa. Amparo quería que la región que mira sumara 100.','bi-calculate');
    if(c.antes==='entero')r.mal('Comparas nueve meses con doce. Así todas parecen hundirse.','bi-tiempo');
    if(c.antes==='mes')r.mal('Comparas de enero a septiembre con el otoño y la Navidad. No son los mismos meses.','bi-tiempo');
    if(o1&&o2&&o3&&o4)r.bien('Cada cuenta mira las filas que tiene que mirar: ni más, ni menos.','bi-calculate');
    return r.cierra(['Ya sé quién se va de viaje. Y no son las seis.','Una tienda descorcha cava y las otras cinco aprietan.'],['A ver cómo les digo a seis tiendas que solo hay un viaje.','Las seis encargadas ya han hecho la maleta.']);
  },
  pistas:['En cada fila del panel, la cuenta solo ve los datos de esa fila.','Pregunta qué debe sumar 100: la región o la empresa entera.','2026 no ha terminado. ¿Con qué trozo de 2025 lo comparas?'],
  fin:'Una medida se recalcula en cada casilla con lo que esa casilla deja ver. Casi todos los números raros de un panel vienen de mirar más filas o menos filas de la cuenta.',
  titulares:{bien:'Zapatos Paso premia a su mejor tienda, esta vez de verdad',mal:'Seis zapaterías se presentan en el aeropuerto con un solo billete'},
  origen:['biA','biF','biG','biH'],
  solucion:D=>({puesto:'all',margen:'medida',cuota:D.cuotaTotal?'all':'sel',antes:'mismo'}),
};
