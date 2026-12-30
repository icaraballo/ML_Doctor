import { suma } from './_comun.js';
const V = [['Ana', 'ana@bodega.es', 'Norte', 120], ['Luis', 'luis@bodega.es', 'Sur', 90], ['Ana', 'ana@bodega.es', 'Norte', 60], ['Noa', 'noa@bodega.es', 'Norte', 200], ['Luis', 'luis@bodega.es', 'Sur', 45]];
const U = ['Ana', 'Luis', 'Noa'];
export default {
  id: 'bi-permisos', titulo: 'El comercial que lo ve todo', nivel: 3, requisitos: ['bi-filtros'],
  persona: { nombre: 'Olalla', oficio: 'jefa comercial de una bodega', aspecto: { pelo: 'rizado', gafas: true } },
  gancho: 'Luis ha abierto el informe y ha visto lo que vende cada compañero. Hoy hay mal ambiente. Son tres comerciales; el año que viene serán treinta.',
  explicacion: ['Se puede publicar <b>un solo informe</b> y que cada persona vea únicamente sus filas. Hace falta una regla y también mirar qué puesto tiene cada uno en el sitio donde se comparte.'],
  reto: { texto: 'Que cada comercial vea solo lo suyo, con una única regla que valga para treinta', pista: 'Entra como los tres. Si una regla es buena y aun así alguien lo ve todo, mira con qué permiso entra.' },
  montar(el, api) {
    const r = api.opciones(el, { etiqueta: 'Regla del rol «Comercial»', opciones: [['nada', 'Ninguna'], ['zona', '[Zona] = "Norte"'], ['ana', '[Nombre] = "Ana"'], ['upn', '[Correo] = USERPRINCIPALNAME( )']], valor: 'nada', cambia: () => pinta() });
    const p = api.opciones(el, { etiqueta: 'En el área de trabajo entran como', opciones: [['col', 'Colaboradores'], ['vis', 'Visores']], valor: 'col', cambia: () => pinta() });
    const u = api.opciones(el, { etiqueta: 'Entrar como', opciones: U.map(x => [x, x]), valor: 'Luis', cambia: () => pinta() });
    const ve = x => { if (p.valor === 'col') return V; const c = x.toLowerCase() + '@bodega.es'; return V.filter(v => ({ nada: true, zona: v[2] === 'Norte', ana: v[0] === 'Ana', upn: v[1] === c })[r.valor]); };
    const t = api.tabla(el, { columnas: ['Comercial', 'Zona', 'Cajas'], filas: [], marca: f => ve(u.valor)[f] && ve(u.valor)[f][0] !== u.valor ? 'mal' : '' });
    const cif = api.cifras(el, [{ id: 's', etiqueta: 'Total que ve', valor: '' }]);
    function pinta() { const F = ve(u.valor); t.poner({ filas: F.map(v => [v[0], v[2], v[3]]) }); cif.poner('s', suma(F.map(v => v[3])) + ' cajas'); }
    pinta();
    api.boton(el, { texto: 'Publicarlo', pulsa: () => {
      const cot = U.find(x => ve(x).some(v => v[0] !== x)), ciego = U.find(x => !ve(x).some(v => v[0] === x));
      if (cot) { u.poner(cot); pinta(); const n = ve(cot).filter(v => v[0] !== cot).length; api.falla(p.valor === 'col' && r.valor !== 'nada' ? `${cot} sigue viendo ${n} filas ajenas. La regla está puesta, pero a quien entra como colaborador no se le aplica.` : `${cot} ve ${n} filas que no son suyas.${ciego ? ` Y ${ciego} no ve las suyas.` : ''}`); }
      else if (ciego) { u.poner(ciego); pinta(); api.falla(`${ciego} abre el informe y está vacío.`); }
      else api.gana('Tres personas, el mismo informe, tres totales distintos. El número treinta solo necesita su correo en la tabla y el rol «Comercial».');
    } });
  },
  nombre: { es: 'Seguridad a nivel de fila', en: 'row-level security (RLS)', texto: 'Un rol lleva un filtro que se aplica siempre a quien está en él. USERPRINCIPALNAME devuelve el correo de quien mira.' },
  mas: 'La regla solo frena a quien entra como <b>visor</b>: administradores, miembros y colaboradores lo ven todo. Con «Ver como» lo pruebas antes de publicar. Esconder una página no es seguridad. Y al compartir: <b>promocionado</b> es que alguien lo recomienda; <b>certificado</b>, que una persona autorizada lo ha revisado. También se pueden programar envíos por correo.',
  resumen: 'Un informe, un rol y el correo de quien mira. Y que entren como visores.',
  llamadas: [{ texto: 'Hago 20 copias del informe, una por delegación, para que nadie vea lo de los demás.', porque: 'Con seguridad por filas basta un informe: cada uno ve su delegación.' }],
  origen: ['BI 11', 'BI 17'], fuentes: ['https://learn.microsoft.com/en-us/fabric/security/service-admin-row-level-security'],
};
export async function prueba(t) {
  await t.elige('Regla del rol', 'upn'); await t.pulsa('Publicarlo'); await t.espera_falla();
  await t.elige('En el área de trabajo', 'vis'); await t.elige('Regla del rol', 'zona'); await t.pulsa('Publicarlo'); await t.espera_falla();
  await t.elige('Regla del rol', 'upn'); await t.pulsa('Publicarlo'); await t.espera_gana();
}
