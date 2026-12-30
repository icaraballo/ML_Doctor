import {azar,media,rango,es,op,informe,escalador,red} from './_comun.js';
const gen=(n,u)=>{const X=[],y=[];rango(n,()=>{const m=Math.round(30+u()*170),h=u.entero(1,5),a=u.entero(0,59);X.push([m,h,a]);y.push(Math.max(20,20+1.6*m+14*h-.9*a+u.normal()*9))});return{X,y}};
export default {
  id:'cli-pisos',tipo:'cliente',titulo:'¿Cuánto pido por este piso?',sector:'Vivienda',nivel:1,
  negocio:'Pisos Lola',edificio:'inmobiliaria',sintoma:'vacio',
  persona:{nombre:'Lola',cargo:'agente inmobiliaria',aspecto:{pelo:'largo',gafas:true}},
  gancho:['Pongo los precios a ojo y ya no me llama nadie.','Tengo 120 pisos vendidos apuntados.','¿Puede salir de ahí un precio que no espante?'],
  problema:'Lola quiere un programa que mire los metros, las habitaciones y los años de un piso y diga su precio. El que le hicieron entrena, pero contesta cosas sin sentido.',
  objetivo:'Equivocarse en 8.000 € o menos, de media, en pisos que no ha visto',
  lecciones:['ml-tipos','ml-normalizar','ml-gradiente'],pago:800,intentos:3,semillas:[1,2,3,4,5,6],
  crear(s){const u=azar(s+40);return{T:gen(120,u),N:gen(300,u)}},
  muestra:D=>({columnas:['metros','habitaciones','años','precio'],filas:rango(4,i=>[...D.T.X[i],es(D.T.y[i])+' mil €'])}),
  pruebas:[
    {id:'dibujo',titulo:'Dibujar el precio según los metros',coste:0,hacer:D=>({texto:'Los puntos suben en línea bastante recta. No hay curva ni escalones.',vistas:[{tipo:'puntos',titulo:'Pisos vendidos',x:'metros',y:'miles de €',series:[{nombre:'Piso',rol:'real',puntos:D.T.X.map((x,i)=>[x[0],D.T.y[i]])}]}]})},
    {id:'escalas',titulo:'Medir cada columna',coste:50,hacer:D=>({texto:'Los metros llegan casi a 200 y las habitaciones, a 5. El modelo solo ve números, así que los metros le gritan.',vistas:[{tipo:'barras',titulo:'Valor más alto de cada columna',barras:['metros','habitaciones','años'].map((t,j)=>{const v=Math.max(...D.T.X.map(x=>x[j]));return{t,v,texto:es(v)}})}]})},
    {id:'tonto',titulo:'Ver cuánto falla decir siempre lo mismo',coste:50,hacer:D=>{const m=media(D.T.y),e=media(D.N.y.map(v=>Math.abs(v-m)));return{texto:`Si contestas siempre el precio medio (${es(m)} mil €), fallas ${es(e)} mil € de media. Lo que montes tiene que mejorar eso con holgura.`,vistas:[]}}}],
  decisiones:[
    {id:'modelo',titulo:'Qué modelo usas',inicial:'logistica',opciones:[op('logistica','Regresión logística','Contesta entre 0 y 1'),op('media','Decir siempre el precio medio'),op('lineal','Regresión lineal','Contesta con un número')]},
    {id:'norm',titulo:'Igualas las escalas',inicial:'no',si:c=>c.modelo!=='media',opciones:[op('max','Entre el máximo'),op('no','No'),op('z','Restar la media y dividir por la desviación')]},
    {id:'alfa',titulo:'Largo del paso, α',inicial:.0001,si:c=>c.modelo!=='media',opciones:[op(.0001,'0,0001'),op(.001,'0,001'),op(.01,'0,01'),op(.1,'0,1'),op(.5,'0,5'),op(2.5,'2,5')]}],
  probar(D,c){
    const r=informe(),{T,N}=D;let f,m=null;
    if(c.modelo==='media'){const mu=media(T.y);f=()=>mu}
    else{const e=escalador(T.X,c.norm);m=red({X:T.X.map(e),Y:T.y.map(v=>v/100),salida:c.modelo==='lineal'?'lineal':'sigmoide',alfa:c.alfa,opt:'gd',pasos:150});f=x=>100*m.f(e(x))}
    const roto=m?.roto,p=N.X.map(f),err=roto?Infinity:media(p.map((v,i)=>Math.abs(v-N.y[i])));
    r.mide('Error medio en pisos nuevos',roto?'se dispara':es(err,1)+' mil €','8 mil € o menos',err<=8);
    if(!roto)r.ve({tipo:'puntos',titulo:'Lo que dice contra lo que costó',x:'precio real (miles de €)',y:'precio que dice',series:[{nombre:'Piso nuevo',rol:'modelo',puntos:p.slice(0,150).map((v,i)=>[N.y[i],v])}],lineas:[{nombre:'Clavado',rol:'neutro',puntos:[[40,40],[420,420]]}]});
    if(m&&!roto&&c.modelo==='lineal')r.ve({tipo:'lineas',titulo:'Cómo bajó el coste',x:'pasos',y:'coste',series:[{nombre:'Coste',rol:'modelo',puntos:m.costes.map((v,i)=>[i*10,v])}]});
    if(c.modelo==='media')r.mal('Dice lo mismo para un estudio que para un ático. No mira el piso.','ml-tipos');
    if(c.modelo==='logistica'&&!roto)r.mal('Este modelo solo sabe contestar entre 0 y 1. Aquí el 1 son 100.000 €, así que ningún piso puede pasar de ahí.','ml-tipos');
    if(roto)r.mal(`Se ha disparado en el paso ${m.pasos}. ${c.norm==='no'?'Con los metros tan grandes, cada paso se pasa de largo.':'Los pasos son demasiado largos.'}`,c.norm==='no'?'ml-normalizar':'ml-gradiente');
    else if(c.modelo!=='media'&&err>8){
      if(c.norm==='no')r.mal('Los metros mandan tanto que obligan a dar pasos diminutos, y así el resto de columnas apenas aprende.','ml-normalizar');
      else if(c.modelo==='lineal')r.mal('Se acabó el tiempo y el coste seguía bajando. Iba bien, pero con pasos muy cortos.','ml-gradiente');
    }
    if(err<=8)r.bien('El precio subía en línea recta: bastaba el modelo más sencillo con las columnas en la misma escala.','ml-normalizar');
    return r.cierra(['Este precio sí me lo creo. Y ya han llamado dos.','El cartel de «Se vende» dura tres días.'],['¿Eso pides por un estudio? Me van a comer viva.','Los pisos siguen en el escaparate y se ponen amarillos.']);
  },
  pistas:['¿Lola quiere un sí o no, o un número?','Metros y habitaciones no se pueden comparar tal cual.','Si el coste seguía bajando al acabar, alarga el paso. Si se dispara, acórtalo.'],
  fin:'El modelo era lo fácil. Lo que no funcionaba era que los metros tapaban a las demás columnas y no había un paso bueno para todas.',
  titulares:{bien:'Los pisos de Lola vuelan a su precio justo',mal:'Piden 90.000 € por un ático y 300.000 por un trastero'},
  origen:['ml-01','ml-02','ml-03'],
  solucion:()=>({modelo:'lineal',norm:'z',alfa:.1}),
};
