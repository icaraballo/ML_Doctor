import {azar,rango,es,pct,media,desv,op,informe} from './_comun.js';
const G=300;
/** Vecinos más cercanos con las columnas elegidas. */
const vecinos=(X,y,x,cols,k=5)=>{const d=X.map((v,i)=>{let s=0;for(const c of cols)s+=(v[c]-x[c])**2;return[s,y[i]]}).sort((a,b)=>a[0]-b[0]);return media(d.slice(0,k).map(v=>v[1]))>.5?1:0};
const mejores=(X,y,cols,n)=>{const m=media(y);return cols.map(c=>{let s=0,q=0,a=0;const mu=media(X.map(v=>v[c]));X.forEach((v,i)=>{const d=v[c]-mu;s+=d*(y[i]-m);q+=d*d;a+=1});return[Math.abs(s)/Math.sqrt(q+1e-9),c]}).sort((a,b)=>b[0]-a[0]).slice(0,n).map(v=>v[1])};
export default {
  id:'cli-laboratorio',tipo:'cliente',titulo:'En el laboratorio nunca falla',sector:'Salud',nivel:2,
  negocio:'BioNorte',edificio:'clinica',sintoma:'averia',
  persona:{nombre:'Irene',cargo:'jefa del laboratorio',aspecto:{pelo:'corto',gafas:true}},
  gancho:['Acertaba el 95 % en nuestras pruebas.','Lo pusimos en el hospital y es como tirar una moneda.','El hospital quiere que le devolvamos el dinero.'],
  problema:'El programa mira 300 medidas de una muestra de sangre y dice si el paciente recaerá. En el laboratorio lo borda y en el hospital no. Irene necesita un modelo que sirva y una nota en la que se pueda confiar.',
  objetivo:'Acertar al menos el 70 % en el hospital y prometer una nota que no se aparte más de 8 puntos de la real',
  lecciones:['ml-fuga','ml-cruzada','ml-reparto'],pago:1500,intentos:3,semillas:[1,8,7,10,11,18,13,20],
  crear(s){
    const u=azar(s+90),trampa=s%2?'codigo':'dosis',buena=trampa==='codigo'?'dosis':'codigo',iT=trampa==='codigo'?0:1,iB=1-iT;
    const persona=()=>{const y=u()<.5?1:0,base=rango(G+2,()=>u.normal());for(let j=2;j<5;j++)base[j]+=y*.6;base[iB]+=y*1.7;base[iT]=y*2+u.normal()*.35;return{y,base}};
    const X=[],Y=[],P=[];rango(80,p=>{const{y,base}=persona();rango(3,()=>{X.push(base.map(v=>v+u.normal()*.15));Y.push(y);P.push(p)})});
    const H=rango(400,()=>{const q=persona();q.base[iT]=u.normal()*.35;return q}); // en el hospital esa casilla todavía está sin rellenar
    return{trampa,buena,X,Y,P,H,u:s};
  },
  muestra:D=>({columnas:['paciente','código de alta','dosis','medida 1','medida 2','¿recayó?'],filas:rango(5,i=>[D.P[i]+1,...D.X[i].slice(0,4).map(v=>es(v,1)),D.Y[i]?'sí':'no'])}),
  pruebas:[
    {id:'pacientes',titulo:'Contar pacientes y muestras',coste:0,hacer:D=>({texto:`Hay ${D.X.length} muestras, pero solo 80 pacientes: a cada uno le sacaron sangre tres veces. Las tres muestras de alguien son casi iguales.`,vistas:[]})},
    {id:'cuando',titulo:'Preguntar cuándo se rellena cada casilla',coste:100,hacer:D=>({texto:D.trampa==='codigo'?'«La dosis se pone al ingresar. El código de alta lo escribe el médico al final, cuando ya sabe si ha recaído».':'«El código de alta es de la vez anterior, ya viene en la ficha al ingresar. La dosis la vamos subiendo cuando alguien recae».',vistas:[]})},
    {id:'orden',titulo:'Leer el cuaderno del laboratorio',coste:75,hacer:()=>({texto:'«1. Miramos los 240 resultados y nos quedamos con las 8 que mejor los explican. 2. Apartamos unas cuantas muestras para el examen. 3. Entrenamos». Es decir: el examen ya había ayudado a elegir las medidas.',vistas:[]})}],
  decisiones:[
    {id:'quita',titulo:'Qué casilla quitas',inicial:'nada',opciones:[op('dosis','La dosis'),op('codigo','El código de alta'),op('nada','Ninguna'),op('ambas','Las dos, por si acaso')]},
    {id:'reparto',titulo:'Cómo apartas el examen',inicial:'fila',opciones:[op('fila','Muestras sueltas, al azar'),op('paciente','Por pacientes enteros')]},
    {id:'elige',titulo:'Cuándo eliges las 8 medidas',inicial:'antes',opciones:[op('antes','Antes, con todos los datos juntos'),op('dentro','Después, solo con los de entrenar')]}],
  probar(D,c){
    const r=informe(),fuera=c.quita==='codigo'?[0]:c.quita==='dosis'?[1]:c.quita==='ambas'?[0,1]:[],cols=rango(G+2).filter(j=>!fuera.includes(j)),{X,Y,P,H}=D;
    const u=azar(D.u+5),todas=mejores(X,Y,cols,8);
    // El examen se repite 4 veces con repartos distintos de 5 trozos.
    const nota=100*media(rango(4,()=>{const g=c.reparto==='fila'?u.baraja(rango(X.length)).map(v=>v%5):(()=>{const q=u.baraja(rango(80));return P.map(p=>q[p]%5)})();let ok=0;
      rango(5,k=>{const I=rango(X.length).filter(i=>g[i]!==k),x=I.map(i=>X[i]),y=I.map(i=>Y[i]),co=c.elige==='antes'?todas:mejores(x,y,cols,8);rango(X.length).filter(i=>g[i]===k).forEach(i=>{ok+=vecinos(x,y,X[i],co)===Y[i]})});return ok/X.length}));
    const real=100*media(H.map(h=>vecinos(X,Y,h.base,todas)===h.y?1:0)),usaT=!fuera.includes(D.trampa==='codigo'?0:1),nT=D.trampa==='codigo'?'el código de alta':'la dosis',nB=D.buena==='codigo'?'El código de alta':'La dosis';
    r.mide('Acierta en el hospital',pct(real),'70 % o más',real>=70);
    r.mide('Nota que prometes',pct(nota),`a 8 puntos o menos de la real (${pct(real)})`,Math.abs(nota-real)<=8);
    r.ve({tipo:'barras',titulo:'Lo prometido y lo real',unidad:'%',barras:[{t:'En el laboratorio',v:nota,texto:pct(nota),rol:'modelo'},{t:'En el hospital',v:real,texto:pct(real),rol:'real'},{t:'Tirar una moneda',v:50,texto:'50 %',rol:'neutro'}]});
    if(usaT)r.mal(`Se apoya en ${nT}, que se escribe cuando ya se sabe si alguien ha recaído. En el hospital, el día que hace falta, esa casilla está vacía.`,'ml-fuga');
    if(c.quita==='ambas'||(c.quita!=='nada'&&usaT))r.mal(`${nB} sí se sabe al ingresar y ayuda mucho. Al quitarla, tiras información buena.`,'ml-fuga');
    if(c.reparto==='fila')r.mal('En el examen salen muestras de pacientes que ya había visto: reconoce a la persona, no la enfermedad.','ml-cruzada');
    if(c.elige==='antes')r.mal('Has elegido las medidas mirando también las respuestas del examen. Entre 300 medidas siempre hay alguna que coincide por suerte.','ml-reparto');
    if(r.medidas.every(m=>m.ok))r.bien('El examen se parece por fin al hospital: pacientes que nunca ha visto y solo lo que se sabe ese día.','ml-fuga');
    return r.cierra(['La nota es peor que antes. Y es la primera que me creo.','El hospital renueva el contrato: lo que se prometió es lo que hay.'],[real<70?'El hospital dice que una moneda les sale más barata.':'Acierta algo, pero les habíamos prometido otra cosa.','Los resultados se apilan en una mesa y nadie los mira.']);
  },
  pistas:['Si es demasiado bueno para ser verdad, busca quién le sopla.','Hay tres muestras de cada persona.','Nada del examen puede ayudar a preparar el modelo, ni siquiera a elegir columnas.'],
  fin:'El modelo hacía trampas sin saberlo. Un examen solo vale si imita el día de verdad: gente nueva y solo los datos que tendrás entonces.',
  titulares:{bien:'BioNorte promete menos y acierta más',mal:'El hospital devuelve la máquina que nunca fallaba'},
  origen:['MD-Teoria-Que-Falta'],
  solucion:D=>({quita:D.trampa,reparto:'paciente',elige:'dentro'}),
};
