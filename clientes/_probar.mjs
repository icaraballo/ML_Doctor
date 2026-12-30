// Prueba cada cliente en todas sus semillas con todas las combinaciones de decisiones. Uso: node _probar.mjs [id…]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const aqui=path.dirname(fileURLToPath(import.meta.url)),raiz=path.join(aqui,'..');
const ids=new Set();for(const d of['ml','ia','bi']){const f=path.join(raiz,`temario-${d}`,'INDICE.md');if(fs.existsSync(f))for(const m of fs.readFileSync(f,'utf8').matchAll(/\b(?:ml|ia|bi)-[a-z0-9-]+/g))ids.add(m[0])}
const pide=process.argv.slice(2),archivos=fs.readdirSync(aqui).filter(f=>/^cli-.*\.js$/.test(f)&&(!pide.length||pide.some(p=>f===p+'.js'||f===p)));
const ED='panaderia, tienda, restaurante, hotel, banco, oficina, fabrica, almacen, clinica, colegio, cine, estadio, granja, taller, supermercado, inmobiliaria, telefonia, ayuntamiento, periodico, aeropuerto'.split(', '),PAGO=[0,[600,1000],[1000,1500],[1500,2200],[2200,3000],[3000,4500]];
/** Comprueba que cada vista lleva los campos de FORMATO.md, con su forma. Devuelve qué falla, o nada. */
const num=Number.isFinite,txt=v=>typeof v==='string'&&v!=='',par=p=>Array.isArray(p)&&p.length===2&&p.every(num),ROLES=['si','no','real','modelo','alerta','neutro'];
const CAMPOS={puntos:['x','y','series','lineas'],lineas:['x','y','series','ticks','marcas'],barras:['barras','unidad','desde'],tabla:['columnas','filas','resaltar'],matriz:['TP','FP','FN','TN','nombres'],mapa:['x','y','ex','ey','valores','puntos','nombres'],rejilla:['valores','cajas'],texto:['lineas'],chat:['mensajes']};
const series=(S,q='series')=>!Array.isArray(S)||!S.length?`faltan ${q}`:S.map(s=>!txt(s.nombre)?`${q} sin nombre`:!ROLES.includes(s.rol)?`rol «${s.rol}»`:!Array.isArray(s.puntos)||!s.puntos.every(par)?`${q}: puntos que no son [x,y]`:'').find(Boolean),cuadro=V=>Array.isArray(V)&&V.length&&V.every(f=>Array.isArray(f)&&f.length===V[0].length&&f.every(num));
function forma(v){
  if(!CAMPOS[v.tipo])return`tipo «${v.tipo}»`;const sobra=Object.keys(v).filter(k=>k!=='tipo'&&k!=='titulo'&&!CAMPOS[v.tipo].includes(k));if(sobra.length)return'campos que no existen: '+sobra;
  if(v.tipo==='puntos'||v.tipo==='lineas')return!txt(v.x)||!txt(v.y)?'faltan los rótulos x, y':series(v.series)||(v.lineas?series(v.lineas,'lineas'):'')||(v.marcas&&!v.marcas.every(m=>num(m.x)&&txt(m.texto))?'marcas':'')||(v.series.every(s=>!s.puntos.length)?'no hay ni un punto':'');
  if(v.tipo==='barras')return!Array.isArray(v.barras)||!v.barras.length||!v.barras.every(b=>txt(b.t)&&num(b.v)&&(!b.rol||ROLES.includes(b.rol)))?'barras':'';
  if(v.tipo==='tabla')return!Array.isArray(v.columnas)||!Array.isArray(v.filas)||!v.filas.every(f=>f.length===v.columnas.length)?'columnas y filas no cuadran':'';
  if(v.tipo==='matriz')return!['TP','FP','FN','TN'].every(k=>num(v[k])&&txt(v.nombres?.[k]))?'matriz':'';
  if(v.tipo==='mapa')return!par(v.x)||!par(v.y)||!txt(v.ex)||!txt(v.ey)||!cuadro(v.valores)||v.valores.length!==v.valores[0].length||(v.puntos||[]).some(p=>p.length!==3||!p.every(num))||v.nombres?.length!==2?'mapa':'';
  if(v.tipo==='rejilla')return!cuadro(v.valores)||(v.cajas||[]).some(c=>![c.x,c.y,c.w,c.h].every(num)||!ROLES.includes(c.rol))?'rejilla':'';
  if(v.tipo==='texto')return!Array.isArray(v.lineas)||!v.lineas.every(l=>typeof l==='string')?'lineas':'';
  return!Array.isArray(v.mensajes)||!v.mensajes.length||!v.mensajes.every(m=>['cliente','asistente','sistema'].includes(m.de)&&txt(m.texto))?'mensajes':'';
}
const VISTAS=['puntos','lineas','barras','tabla','matriz','mapa','rejilla','texto','chat'];let malos=0;
const combos=(C,D)=>{let L=[{}];for(const d of C.decisiones)L=L.flatMap(c=>!d.si||d.si(c)?d.opciones.map(o=>({...c,[d.id]:o.v})):[c]);return L};
for(const a of archivos){
  const C=(await import('./'+a)).default,E=[],F=(ok,t)=>{if(!ok&&!E.includes(t))E.push(t)};let peor=0,mejor=1,lento=0,n=0;const mueve=new Set(),usadas=new Set(),texto=JSON.stringify(C);
  F(C.id+'.js'===a,'id y archivo');F(C.negocio?.length<=16,'negocio largo');F(ED.includes(C.edificio),'edificio '+C.edificio);F(['cola','vacio','averia','quejas'].includes(C.sintoma),'sintoma');
  F(C.gancho.length>=2&&C.gancho.length<=4,'gancho');F(C.lecciones.length>=2&&C.lecciones.length<=4,'nº de lecciones');C.lecciones.forEach(l=>F(ids.has(l),'no existe '+l));
  F(C.pago>=PAGO[C.nivel][0]&&C.pago<=PAGO[C.nivel][1],'pago');F(C.pruebas.some(p=>p.coste===0),'ninguna prueba gratis');F(C.pruebas.every(p=>p.coste<=150),'prueba cara');
  F(C.titulares?.bien&&C.titulares?.mal&&C.fin&&C.pistas?.length,'textos');F(!/lección|ejercicio|aprender[áa]s|muy bien/i.test(texto),'tono de escuela');F(!/—|→ /.test(texto),'raya');
  const ini={};for(const d of C.decisiones)if(!d.si||d.si(ini))ini[d.id]=d.inicial;const sols=new Set();
  const vis=(vs,dd)=>{F(Array.isArray(vs),'vistas');vs.forEach(v=>{const mal=forma(v);F(!mal,`vista «${v.titulo}» en ${dd}: ${mal}`);F(VISTAS.includes(v.tipo)&&v.titulo,`vista ${v.tipo} en ${dd}`);F(!/null|NaN|undefined/.test(JSON.stringify(v)),`vista con huecos: ${v.titulo}`)})};
  for(const s of C.semillas){const D=C.crear(s),L=combos(C,D);n=L.length;const M=C.muestra(D);F(M.columnas.length&&M.filas.every(f=>f.length===M.columnas.length),'muestra');
    for(const p of C.pruebas){const q=p.hacer(D);F(typeof q.texto==='string'&&!/undefined|NaN/.test(q.texto),'prueba '+p.id);vis(q.vistas,p.id)}
    const R=new Map();let g=0;
    for(const c of L){const t=performance.now(),r=C.probar(D,c);lento=Math.max(lento,performance.now()-t);R.set(JSON.stringify(c),r.ok);g+=r.ok;
      F(r.medidas.length&&r.cliente&&r.consecuencia,'resultado incompleto');F(!/undefined|NaN/.test(JSON.stringify(r)),'NaN en resultado');vis(r.vistas,'probar');
      F(r.porque.length&&(r.ok||r.porque.some(p=>p.tono==='mal')),`falla sin explicar (semilla ${s}): ${JSON.stringify(c)}`);r.porque.forEach(p=>{if(p.leccion){usadas.add(p.leccion);F(ids.has(p.leccion),'no existe '+p.leccion)}})}
    const sol=C.solucion(D);sols.add(JSON.stringify(sol));const so=JSON.stringify(sol);F(R.has(so),'la solución no es una combinación: '+so);F(R.get(so),`la teoría no gana (semilla ${s})`);F(!C.probar(D,ini).ok,`lo inicial gana (semilla ${s})`);
    F(JSON.stringify(C.probar(D,sol))===JSON.stringify(C.probar(D,sol)),'no es repetible');
    for(const d of C.decisiones)if(d.id in sol)for(const o of d.opciones){const x={};for(const e of C.decisiones){const y=e.id===d.id?o.v:e.id in sol?sol[e.id]:e.inicial;if(!e.si||e.si(x))x[e.id]=y}if(R.get(JSON.stringify(x))===false)mueve.add(d.id)}
    peor=Math.max(peor,g/L.length);mejor=Math.min(mejor,g/L.length)}
  C.decisiones.forEach(d=>F(mueve.has(d.id),'sobra la decisión '+d.id));F(peor<=1/6+1e-9,'demasiado fácil');C.lecciones.forEach(l=>F(usadas.has(l),'no se usa '+l));
  const tres=1-(1-peor)**3;if(E.length)malos++;
  console.log(`${E.length?'✗':'✓'} ${C.id.padEnd(18)} N${C.nivel} ${String(n).padStart(4)} combinaciones · ganan ${(100*mejor).toFixed(1)}-${(100*peor).toFixed(1)} % · al azar en 3 intentos ${(100*tres).toFixed(0)} % · ${sols.size} soluciones · ${lento.toFixed(0)} ms${E.map(e=>'\n     '+e).join('')}`);
}
console.log(malos?`${malos} con fallos`:'Todo en verde');process.exit(malos?1:0);
