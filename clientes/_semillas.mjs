// Busca semillas en las que gana la teoría, falla lo inicial y no gana más de 1 de cada `lim`. Uso: node _semillas.mjs id [hasta] [lim]
const [id,hasta=30,lim=8,desde=1]=process.argv.slice(2),C=(await import('./'+id+'.js')).default,L=C.decisiones.reduce((L,d)=>L.flatMap(c=>!d.si||d.si(c)?d.opciones.map(o=>({...c,[d.id]:o.v})):[c]),[{}]),ini={};
for(const d of C.decisiones)if(!d.si||d.si(ini))ini[d.id]=d.inicial;const bien=[],mal=[];
for(let s=+desde;s<=+hasta;s++){const D=C.crear(s),so=C.solucion(D),a=C.probar(D,so).ok,b=C.probar(D,ini).ok;if(!a||b){mal.push(s+(a?'i':'t'));continue}const g=L.filter(c=>C.probar(D,c).ok).length;(g<=L.length/lim?bien:mal).push(g<=L.length/lim?`${s}`:`${s}(${g})`)}
console.log(id,L.length,'combinaciones. Sirven:',bien.join(','),'· no:',mal.join(' '));
