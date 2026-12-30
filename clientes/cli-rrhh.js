import {azar,rango,es,pct,suma,op,informe} from './_comun.js';
const DEP=['Ventas','Almacén','Oficina','Taller'],MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
export default {
  id:'cli-rrhh',tipo:'cliente',titulo:'Somos 300 y el panel cuenta 900',sector:'Recursos humanos',nivel:3,
  negocio:'Grupo Olmo',edificio:'oficina',sintoma:'quejas',
  persona:{nombre:'Marisa',cargo:'directora de personal',aspecto:{pelo:'moño',gafas:true}},
  gancho:['Según el panel, trabajan aquí unas 900 personas. Somos 300.','Todo el mundo ve los sueldos de todo el mundo.','Hoy ha dimitido uno por lo que cobra su compañero.'],
  problema:'Alguien juntó empleados, cursos y ausencias en una sola tabla enorme. Las cifras salen infladas, las bajas aparecen en el mes que no es y no hay secretos.',
  objetivo:'Plantilla exacta, bajas en su mes, que cada jefe vea solo a su equipo y que el panel llegue a tiempo',
  lecciones:['bi-estrella','bi-dos-fechas','bi-permisos','bi-conexion'],pago:2200,intentos:3,semillas:[1,2,3,4,5,6,7,8],
  crear(s){
    const u=azar(s+1700),vivo=s%2===0,E=rango(300,i=>{const alta=u.entero(1,12),sale=u()<.24;return{id:i+1,dep:u.entero(0,3),alta,baja:sale?u.entero(Math.max(alta,6),12):0,sueldo:20000+u.entero(0,30)*1000,cursos:u.entero(0,4),aus:u.entero(0,2)}});
    return{vivo,E,filas:vivo?.4:38,espera:vivo?5:24*60};
  },
  muestra:D=>({columnas:['empleado','departamento','curso','ausencia','sueldo'],filas:(()=>{const e=D.E.find(x=>x.cursos>1&&x.aus>1);return rango(Math.min(5,e.cursos*e.aus),i=>[e.id,DEP[e.dep],'curso '+(1+i%e.cursos),'ausencia '+(1+Math.floor(i/e.cursos)),es(e.sueldo)+' €'])})()}),
  pruebas:[
    {id:'filas',titulo:'Contar filas por empleado',coste:0,hacer:D=>{const e=D.E.find(x=>x.cursos>1&&x.aus>1);return{texto:`El empleado ${e.id} sale ${e.cursos*e.aus} veces: ${e.cursos} cursos por ${e.aus} ausencias. Cada curso se ha cruzado con cada ausencia.`,vistas:[]}}},
    {id:'uso',titulo:'Preguntar para qué usan el panel',coste:100,hacer:D=>({texto:D.vivo?'«Para cubrir turnos. Si alguien avisa de que no viene, lo necesito ver antes de cinco minutos». La tabla de turnos es pequeña: 400.000 filas.':'«Para la reunión de los lunes. Con tenerlo al día por la mañana, sobra. Eso sí, que los filtros vayan rápidos». Los fichajes son 38 millones de filas y crecen poco cada día.',vistas:[]})},
    {id:'bajas',titulo:'Mirar el gráfico de bajas',coste:75,hacer:D=>({texto:'Hay bajas en enero, cuando aún no se había ido nadie. El gráfico usa la fecha en la que entraron, porque es la única relación activa con el calendario.',vistas:[{tipo:'barras',titulo:'Bajas por mes, según el panel',barras:MES.map((m,i)=>({t:m,v:D.E.filter(e=>e.baja&&e.alta===i+1).length}))}]})}],
  decisiones:[
    {id:'modelo',titulo:'Cómo organizas las tablas',inicial:'plana',opciones:[op('cruce','Cursos y ausencias unidos entre sí por empleado','Relación de muchos a muchos'),op('plana','Una sola tabla larguísima con todo dentro'),op('estrella','Empleados filtra a dos tablas: cursos y ausencias')]},
    {id:'bajas',titulo:'Las bajas de cada mes',inicial:'activa',opciones:[op('activa','COUNTROWS con la relación que ya está activa'),op('otra','CALCULATE con USERELATIONSHIP y la fecha de baja')]},
    {id:'permiso',titulo:'Quién ve qué',inicial:'todos',opciones:[op('oculta','Ocultar la página de sueldos'),op('todos','Todos ven todo'),op('copias','Un archivo distinto para cada jefe'),op('filas','Una regla de filas para cada jefe')]},
    {id:'conexion',titulo:'Cómo llegan los datos',inicial:'importa',opciones:[op('incremental','Copiar solo lo nuevo cada noche','Importar con actualización incremental'),op('importa','Copiarlo todo entero cada noche','Importar'),op('directa','Preguntar al origen en cada clic','DirectQuery')]}],
  probar(D,c){
    const r=informe(),filas=e=>c.modelo==='estrella'?1:Math.max(1,e.cursos)*Math.max(1,e.aus),act=D.E.filter(e=>!e.baja),gente=c.modelo==='estrella'?D.E.length:suma(D.E.map(filas));
    const real=MES.map((_,i)=>D.E.filter(e=>e.baja===i+1).length),pan=MES.map((_,i)=>suma(D.E.filter(e=>e.baja&&(c.bajas==='otra'?e.baja:e.alta)===i+1).map(filas))),mal=suma(real.map((v,i)=>Math.abs(v-pan[i])));
    const ajenos=c.permiso==='todos'||c.permiso==='oculta'?300-Math.round(300/4):0,archivos=c.permiso==='copias'?4:1;
    // Minutos por carga y segundos por clic: cuentas sencillas a partir de los millones de filas.
    const carga=c.conexion==='directa'?0:(c.conexion==='importa'?D.filas*9:3+D.filas*.15)*archivos,clic=c.conexion==='directa'?1.2+D.filas*.45:.3+D.filas*.01,retraso=c.conexion==='directa'?1:24*60;
    const llega=retraso<=D.espera&&carga<=60&&clic<=2;
    r.mide('Personas que cuenta el panel',es(gente),'300',gente===300);
    r.mide('Bajas en el mes equivocado',es(mal),'0',mal===0);
    r.mide('Sueldos ajenos que ve cada jefe',c.permiso==='copias'?'0, con 4 archivos que mantener':es(ajenos),'0, con un solo panel',ajenos===0&&archivos===1);
    r.mide('Carga, retraso y espera por clic',`${es(carga)} min, ${retraso===1?'al momento':'hasta un día'}, ${es(clic,1)} s`,`${D.vivo?'al momento':'al día siguiente'}, carga de 60 min o menos y clic de 2 s o menos`,llega);
    r.ve({tipo:'lineas',titulo:'Bajas por mes',x:'mes',y:'personas',ticks:MES,series:[{nombre:'De verdad',rol:'real',puntos:real.map((v,i)=>[i,v])},{nombre:'Tu panel',rol:'modelo',puntos:pan.map((v,i)=>[i,v])}]});
    if(c.modelo==='plana')r.mal('Cada curso se multiplica por cada ausencia, y quien tiene tres de cada sale nueve veces.','bi-estrella');
    if(c.modelo==='cruce')r.mal('Unir dos tablas de hechos entre sí multiplica igual. Las dos deben colgar de Empleados, no la una de la otra.','bi-estrella');
    if(c.bajas==='activa')r.mal('Cuenta las bajas en el mes en que la gente entró. Para usar la fecha de salida hay que pedir la otra relación.','bi-dos-fechas');
    if(c.permiso==='todos')r.mal('Cualquiera abre el panel y ve el sueldo de cualquiera.','bi-permisos');
    if(c.permiso==='oculta')r.mal('Ocultar una página no protege nada: los datos siguen dentro y se pueden sacar de otras maneras.','bi-permisos');
    if(c.permiso==='copias')r.mal('Cuatro archivos son cuatro sitios donde equivocarse, y el mes que viene uno se queda sin actualizar.','bi-permisos');
    if(!llega){if(D.vivo)r.mal('Una copia de anoche no sabe quién ha avisado esta mañana. Con una tabla tan pequeña, se puede preguntar al origen cada vez.','bi-conexion');
      else r.mal(c.conexion==='directa'?`Preguntar a 38 millones de filas en cada clic son ${es(clic)} segundos mirando la ruedecita, y nadie necesita el dato al minuto.`:'Cada noche vuelve a copiar 38 millones de filas para añadir unas pocas. No acaba a tiempo.','bi-conexion')}
    if(r.medidas.every(m=>m.ok))r.bien('Cada persona está una vez, cada fecha usa su relación y cada jefe ve lo suyo.','bi-estrella');
    return r.cierra(['Trescientos. Por fin trabajo en la empresa en la que trabajo.','En la máquina del café se habla de fútbol, no de sueldos.'],[gente!==300?`Sigo buscando a los otros ${es(gente-300)} empleados.`:ajenos?'Otro que ha visto lo que cobra el de al lado.':'Las cifras están bien, pero cuando me llegan ya no me sirven.','Hay corrillos en el pasillo y tres cartas de dimisión en la mesa.']);
  },
  pistas:['Mira cuántas filas ocupa una sola persona.','Un empleado tiene dos fechas y el calendario solo mira una.','Pregunta cuánto puede esperar el dato y cuántas filas hay.'],
  fin:'Empleados es la lista de quién; cursos y ausencias son cosas que pasaron. Si cada cosa vive en su tabla y todas se unen a la lista, nada se multiplica.',
  titulares:{bien:'El Grupo Olmo descubre que son 300',mal:'Una empresa de 300 personas encarga 900 cestas de Navidad'},
  origen:['biE','biF','biH','biK'],
  solucion:D=>({modelo:'estrella',bajas:'otra',permiso:'filas',conexion:D.vivo?'directa':'incremental'}),
};
