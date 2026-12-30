import {
  validateStarSchema,
  propagateFilters,
  applySCD,
  countFunctions,
  calcPlacementEval,
  evalSwitch,
  evalDAXCalculate,
  evalRankX,
  evalContextTransition,
  evalUserRelationship,
  evalTimeIntelligence,
} from '../../engine/math-bi.js';
import {
  escapeHTML,
  fmtNum,
  renderStarDiagramSVG,
  renderBarChartSVG,
  renderDataTableHTML,
} from '../charts.js';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj ?? {}));
}

function clamp(v, lo, hi) {
  const n = Number(v);
  if (!Number.isFinite(n)) return lo;
  return Math.max(lo, Math.min(hi, n));
}

const SAMPLE_STORES = [
  { id: 'T1', name: 'Norte', target: 1000 },
  { id: 'T2', name: 'Sur', target: 800 },
  { id: 'T3', name: 'Este', target: 600 },
];

const SAMPLE_PRODUCTS = [
  { id: 'P1', name: 'Panel Solar', category: 'Energía' },
  { id: 'P2', name: 'Batería', category: 'Almacenaje' },
];

const SAMPLE_SALES = [
  { id: 1, storeId: 'T1', productId: 'P1', city: 'Madrid', day: 'Lun', orderDate: '2026-01-12', shipDate: '2026-02-02', amount: 320 },
  { id: 2, storeId: 'T1', productId: 'P2', city: 'Madrid', day: 'Mar', orderDate: '2026-02-15', shipDate: '2026-03-04', amount: 480 },
  { id: 3, storeId: 'T1', productId: 'P1', city: 'Madrid', day: 'Mié', orderDate: '2026-03-20', shipDate: '2026-04-08', amount: 250 },
  { id: 4, storeId: 'T2', productId: 'P1', city: 'Sevilla', day: 'Lun', orderDate: '2026-04-09', shipDate: '2026-05-01', amount: 410 },
  { id: 5, storeId: 'T2', productId: 'P2', city: 'Sevilla', day: 'Mar', orderDate: '2026-05-14', shipDate: '2026-06-02', amount: 390 },
  { id: 6, storeId: 'T3', productId: 'P1', city: 'Bilbao', day: 'Mié', orderDate: '2026-08-18', shipDate: '2026-09-03', amount: 290 },
  { id: 7, storeId: 'T3', productId: 'P2', city: 'Bilbao', day: 'Jue', orderDate: '2026-12-05', shipDate: '2026-12-21', amount: 340 },
];

const MODE_DEFAULTS = {
  star: { schemaMode: 'flat', hasDateTable: false, dedupeDimKeys: false },
  relations: { activeRel: false, bidi: true, dateTableSorted: false, grainFix: false, filterStore: 'ALL' },
  dates: { hasDateTable: false, sortByMonthNum: false },
  grain: { granularity: 'monthly-repeat' },
  userel: { dateField: 'orderDate', useInactive: false },
  scd: { scdMode: 'type1' },
  count: { fn: 'COUNTROWS' },
  placement: { kind: 'column' },
  context: { useMeasure: false, filterCity: 'Madrid' },
  switch: { descending: false },
  calculate: { modifier: 'none' },
  rankx: { useAll: false, checkHasOneValue: false },
  transition: { expr: 'bare-sum' },
  time: { fn: 'TOTALYTD', hasDateTable: false, cutoffMonth: 5 },
};

function getMode(mission) {
  return mission?.config?.mode || 'star';
}

function getDefaults(mission) {
  const mode = getMode(mission);
  const base = MODE_DEFAULTS[mode] || MODE_DEFAULTS.star;
  return clone({ ...base, ...(mission?.defaults || {}) });
}

function evaluateStar(mission, s) {
  const schemaMode = s.schemaMode || 'flat';
  const hasDateTable = Boolean(s.hasDateTable);
  const dedupeDimKeys = Boolean(s.dedupeDimKeys);
  const res = validateStarSchema({
    mode: schemaMode,
    hasDateTable,
    hasDuplicateDimKeys: !dedupeDimKeys,
  });

  return {
    passed: res.ok,
    score: res.ok ? 98 : clamp(res.filterReliability, 10, 78),
    metrics: [
      { label: 'Fiabilidad filtro', value: `${res.filterReliability}%`, good: res.filterReliability >= 90 },
      { label: 'RAM modelo', value: `${fmtNum(res.storageMB, 1)} MB`, good: res.storageMB <= 25 },
      { label: 'Redundancias', value: String(res.redundancies), good: res.redundancies === 0 },
      { label: 'Tabla fechas', value: hasDateTable ? 'Dedicada' : 'Falta', good: hasDateTable },
    ],
    feedback: res.ok
      ? `Esquema en estrella limpio (${fmtNum(res.storageMB, 1)} MB, 0 redundancias, fiabilidad ${res.filterReliability}%): hechos en el centro y dimensiones únicas 1→* alrededor.`
      : res.issues.join(' '),
    hint: `Elige "Esquema en Estrella", añade una tabla de Fechas dedicada y elimina claves duplicadas en las dimensiones para garantizar cardinalidad 1→*.`,
    data: { mode: 'star', schemaMode, hasDateTable, dedupeDimKeys, res },
  };
}

function evaluateRelations(mission, s) {
  const activeRel = Boolean(s.activeRel);
  const bidi = Boolean(s.bidi);
  const dateTableSorted = Boolean(s.dateTableSorted);
  const grainFix = Boolean(s.grainFix);
  const filterStore = s.filterStore || 'ALL';

  const res = propagateFilters(SAMPLE_SALES, SAMPLE_PRODUCTS, SAMPLE_STORES, {
    activeRel: activeRel ? 'orderDate' : 'shipDate',
    bidi,
    filterStore: filterStore === 'ALL' ? null : filterStore,
    dateTableSorted,
    grainMismatch: !grainFix,
  });

  const passed = activeRel && !bidi && dateTableSorted && grainFix;

  return {
    passed,
    score: passed ? 97 : clamp(Math.round((activeRel ? 25 : 0) + (!bidi ? 25 : 0) + (dateTableSorted ? 25 : 0) + (grainFix ? 25 : 0)), 10, 78),
    metrics: [
      { label: 'Ventas filtradas', value: `${fmtNum(res.totalSales, 0)} €`, good: null },
      { label: 'Objetivo modelo', value: `${fmtNum(res.targetTotal, 0)} €`, good: grainFix },
      { label: 'Orden meses', value: res.monthOrder.slice(0, 3).join(', '), good: dateTableSorted },
      { label: 'Dirección filtro', value: bidi ? 'Bidireccional (riesgo)' : 'Única (1 → *)', good: !bidi },
    ],
    feedback: passed
      ? `Relaciones saneadas: propagación 1→* sin ambigüedad, meses ordenados cronológicamente (${res.monthOrder.join(', ')}) y objetivo exacto (${fmtNum(res.targetTotal, 0)} €) sin repetirse por fila.`
      : `${!activeRel ? 'Activa la relación principal correcta (fecha de pedido). ' : ''}${res.warning || 'Revisa dirección única, orden cronológico y granularidad.'}`,
    hint: `Activa la relación principal, desactiva el filtro bidireccional global, ordena los meses por número y corrige el desajuste de granularidad.`,
    data: { mode: 'relations', res, activeRel, bidi, dateTableSorted, grainFix, filterStore },
  };
}

function evaluateDates(mission, s) {
  const hasDateTable = Boolean(s.hasDateTable);
  const sortByMonthNum = Boolean(s.sortByMonthNum);

  const res = propagateFilters(SAMPLE_SALES, SAMPLE_PRODUCTS, SAMPLE_STORES, {
    activeRel: 'orderDate',
    dateTableSorted: sortByMonthNum,
  });

  const passed = hasDateTable && sortByMonthNum;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((hasDateTable ? 45 : 10) + (sortByMonthNum ? 45 : 10)), 10, 78),
    metrics: [
      { label: 'Primer mes eje', value: res.monthOrder[0] || '—', good: sortByMonthNum },
      { label: 'Secuencia', value: res.monthOrder.slice(0, 4).join(' → '), good: sortByMonthNum },
      { label: 'Tabla de fechas', value: hasDateTable ? 'Marcada (continua)' : 'Automática', good: hasDateTable },
    ],
    feedback: passed
      ? `Tabla de fechas continua marcada y columna Mes ordenada por Nº de Mes: el eje empieza en "${res.monthOrder[0]}" (${res.monthOrder.join(' → ')}).`
      : `Ahora el eje muestra "${res.monthOrder.join(' → ')}"${!sortByMonthNum ? ' (orden alfabético: abril sale primero que enero!). ' : '. '}${!hasDateTable ? 'Además falta marcar una tabla de fechas dedicada para inteligencia temporal.' : ''}`,
    hint: `Activa una tabla de fechas continua y usa "Ordenar por columna → Nº de Mes" para evitar que "abr" y "ago" salgan antes que "ene".`,
    data: { mode: 'dates', res, hasDateTable, sortByMonthNum },
  };
}

function evaluateGrain(mission, s) {
  const cfg = mission?.config || {};
  const granularity = s.granularity || 'monthly-repeat';
  const expected = cfg.expectedGranularity;
  const valid = expected ? [expected] : ['split-target', 'bridge-table'];

  const res = propagateFilters(SAMPLE_SALES, SAMPLE_PRODUCTS, SAMPLE_STORES, {
    activeRel: 'orderDate',
    grainMismatch: granularity === 'monthly-repeat',
  });

  const trueTarget = SAMPLE_STORES.reduce((a, st) => a + st.target, 0);
  const inflation = trueTarget > 0 ? res.targetTotal / trueTarget : 1;
  const passed = valid.includes(granularity);

  return {
    passed,
    score: passed ? 98 : 20,
    metrics: [
      { label: 'Ventas reales', value: `${fmtNum(res.totalSales, 0)} €`, good: null },
      { label: 'Objetivo real', value: `${fmtNum(trueTarget, 0)} €`, good: null },
      { label: 'Objetivo mostrado', value: `${fmtNum(res.targetTotal, 0)} €`, good: inflation <= 1.01 },
      { label: 'Factor inflación', value: `${fmtNum(inflation, 1)}×`, good: inflation <= 1.01 },
    ],
    feedback: passed
      ? `Granularidad resuelta con "${granularity}": el objetivo suma exactamente ${fmtNum(res.targetTotal, 0)} € sin repetirse en cada línea de pedido.`
      : `Al repetir el objetivo mensual en la tabla de hechos diaria ("monthly-repeat"), se multiplica ${fmtNum(inflation, 1)}× (muestra ${fmtNum(res.targetTotal, 0)} € en lugar de ${fmtNum(trueTarget, 0)} €).`,
    hint: `Nunca copies objetivos mensuales dentro de filas diarias: separa la tabla de objetivos en su propio grano o conéctala mediante dimensiones comunes.`,
    data: { mode: 'grain', res, granularity, trueTarget },
  };
}

function evaluateUserel(mission, s) {
  const cfg = mission?.config || {};
  const dateField = s.dateField || 'orderDate';
  const useInactive = Boolean(s.useInactive);
  const expectedField = cfg.expectedDateField || 'shipDate';
  const reqInactive = cfg.requireInactive !== false;

  const res = evalUserRelationship(SAMPLE_SALES, { dateField, useInactive });
  const activeRes = evalUserRelationship(SAMPLE_SALES, { dateField: 'orderDate', useInactive: false });
  const passed = dateField === expectedField && (!reqInactive || useInactive);

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((dateField === expectedField ? 45 : 15) + (useInactive ? 35 : 0)), 10, 78),
    metrics: [
      { label: 'Eje temporal usado', value: useInactive ? dateField : 'orderDate (activa)', good: passed },
      { label: 'USERELATIONSHIP', value: useInactive ? 'Activada en CALCULATE' : 'Inactiva', good: !reqInactive || useInactive },
      { label: 'Meses con envíos', value: String(res.byMonth.length), good: null },
    ],
    feedback: passed
      ? `CALCULATE(..., USERELATIONSHIP(Fecha, ${dateField})) activa temporalmente la relación inactiva para medir por fecha de envío (${res.byMonth.map((b) => b.month).join(', ')}).`
      : `Sin USERELATIONSHIP activa sobre "${expectedField}", Power BI sigue usando la relación activa por defecto (fecha de pedido) y desplaza las ventas al mes equivocado.`,
    hint: `Solo puede haber una relación activa entre dos tablas: deja la relación por fecha de envío como inactiva y actívala puntualmente dentro de CALCULATE con USERELATIONSHIP.`,
    data: { mode: 'userel', res, activeRes, dateField, useInactive },
  };
}

function evaluateSCD(mission, s) {
  const cfg = mission?.config || {};
  const customers = [
    { id: 'C1', city: 'Madrid', changeDate: '2026-06-01' },
    { id: 'C2', city: 'Sevilla' },
  ];
  const sales = [
    { customerId: 'C1', date: '2026-02-10', amount: 1200 },
    { customerId: 'C1', date: '2026-04-15', amount: 900 },
    { customerId: 'C1', date: '2026-08-20', amount: 700 },
    { customerId: 'C2', date: '2026-03-05', amount: 500 },
  ];
  const scdMode = s.scdMode || 'type1';
  const expected = cfg.expectedMode || 'type2';

  const res = applySCD(customers, sales, {
    mode: scdMode,
    newCityMap: { C1: { city: 'Valencia', effectiveDate: '2026-06-01' } },
  });
  const passed = scdMode === expected;

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Tipo SCD', value: scdMode === 'type2' ? 'Tipo 2 (Historial)' : 'Tipo 1 (Sobrescribir)', good: passed },
      { label: 'Madrid (histórico)', value: `${fmtNum(res.salesByCity.Madrid || 0, 0)} €`, good: scdMode === 'type2' },
      { label: 'Valencia (actual)', value: `${fmtNum(res.salesByCity.Valencia || 0, 0)} €`, good: null },
    ],
    feedback: passed
      ? res.note
      : `Con SCD Tipo 1 sobrescribiste al cliente C1 y sus 2.100 € vendidos en Madrid desaparecieron retrospectivamente hacia Valencia (Madrid = 0 €).`,
    hint: expected === 'type2'
      ? `Cuando importa saber dónde vivió o compró el cliente en cada momento pasado, usa SCD Tipo 2 (nueva fila con fechas de vigencia).`
      : `Si no necesitas historial pasado y solo importa el atributo actual, usa SCD Tipo 1.`,
    data: { mode: 'scd', res, scdMode },
  };
}

function evaluateCount(mission, s) {
  const cfg = mission?.config || {};
  const rows = cfg.rows || [
    { id: 1, cliente: 'Ana' },
    { id: 2, cliente: 'Luis' },
    { id: 3, cliente: 'Ana' },
    { id: 4, cliente: null },
    { id: 5, cliente: 'Clara' },
    { id: 6, cliente: '' },
  ];
  const fn = s.fn || 'COUNTROWS';
  const expectedFn = cfg.expectedFn || 'DISTINCTCOUNT';
  const res = countFunctions(rows, 'cliente');

  const valMap = {
    COUNTROWS: res.countRows,
    COUNTA: res.countA,
    COUNTBLANK: res.countBlank,
    DISTINCTCOUNT: res.distinctCount,
  };
  const chosenVal = valMap[fn] ?? res.countRows;
  const passed = fn === expectedFn;

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: `Resultado ${fn}`, value: String(chosenVal), good: passed },
      { label: 'COUNTROWS', value: String(res.countRows), good: null },
      { label: 'COUNTA (no vacíos)', value: String(res.countA), good: null },
      { label: 'DISTINCTCOUNT', value: `${res.distinctCount} (incl. BLANK)`, good: null },
    ],
    feedback: passed
      ? `${fn} devuelve ${chosenVal}. En DAX real: COUNTROWS cuenta todas las filas (${res.countRows}), COUNTA excluye vacíos (${res.countA}), COUNTBLANK cuenta los vacíos (${res.countBlank}) y DISTINCTCOUNT cuenta valores únicos incluyendo BLANK (${res.distinctCount}).`
      : `${fn} devuelve ${chosenVal}, pero necesitas "${expectedFn}" (${valMap[expectedFn]}). Recuerda que en DAX, DISTINCTCOUNT incluye BLANK como un elemento distinto.`,
    hint: `Compara las cuatro funciones sobre la tabla con 2 nulos y 1 repetido: cada una responde a una pregunta distinta.`,
    data: { mode: 'count', rows, res, fn },
  };
}

function evaluatePlacement(mission, s) {
  const cfg = mission?.config || {};
  const kind = s.kind || 'column';
  const expectedKind = cfg.expectedKind || cfg.targetKind || 'measure';
  const res = calcPlacementEval(kind);
  const passed = kind === expectedKind;

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Cuándo se evalúa', value: res.evaluatedAt === 'refresh' ? 'Al actualizar datos' : res.evaluatedAt === 'visual' ? 'Por visual' : 'Sobre matriz visual', good: passed },
      { label: 'Reacciona a filtros', value: res.reactsToFilter ? 'Sí' : 'No (estática)', good: expectedKind === 'measure' ? res.reactsToFilter : null },
      { label: 'Consume RAM tabla', value: res.addsModelRAM ? 'Sí' : 'No', good: expectedKind === 'measure' ? !res.addsModelRAM : null },
      { label: 'Sirve en eje/filtro', value: res.canUseVisualAxis ? 'Sí' : 'No (solo valores)', good: null },
    ],
    feedback: passed ? res.summary : `${res.summary} Para este objetivo necesitas "${expectedKind}".`,
    hint: `Regla de oro: las columnas calculadas se calculan al actualizar los datos (ocupan RAM y sirven en ejes); las medidas (y cálculos visuales) se evalúan al momento por cada visual según los filtros.`,
    data: { mode: 'placement', kind, res },
  };
}

function evaluateContext(mission, s) {
  const cfg = mission?.config || {};
  const useMeasure = Boolean(s.useMeasure);
  const filterCity = s.filterCity || 'Madrid';

  const measureRes = evalDAXCalculate(SAMPLE_SALES, {
    groupBy: 'city',
    activeFilter: filterCity === 'Todas' ? {} : { city: filterCity },
    modifier: 'none',
    valueCol: 'amount',
  });
  const totalAll = SAMPLE_SALES.reduce((a, r) => a + r.amount, 0);
  const activeCityRow = measureRes.rows.find((r) => r.group === filterCity);
  const displayedVal = useMeasure
    ? (filterCity === 'Todas' ? totalAll : (activeCityRow?.value ?? 0))
    : totalAll;

  const passed = useMeasure && (!cfg.expectedCity || filterCity === cfg.expectedCity);

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Tipo cálculo', value: useMeasure ? 'Medida (Contexto filtro)' : 'Columna fija (sin filtro)', good: useMeasure },
      { label: `Filtro (${filterCity})`, value: `${fmtNum(displayedVal, 0)} €`, good: useMeasure },
      { label: 'Total global', value: `${fmtNum(totalAll, 0)} €`, good: null },
    ],
    feedback: passed
      ? `La medida DAX reacciona al contexto de filtro (${filterCity}) y devuelve ${fmtNum(displayedVal, 0)} € en lugar de congelar ${fmtNum(totalAll, 0)} €.`
      : `Sin usar una medida dinámica, el cálculo no responde al segmentador "${filterCity}" y muestra siempre ${fmtNum(totalAll, 0)} € estáticos.`,
    hint: `Las agregaciones dinámicas frente a segmentadores deben ir en Medidas DAX (que leen el contexto de filtro), no en columnas precalculadas.`,
    data: { mode: 'context', measureRes, useMeasure, filterCity, totalAll, displayedVal },
  };
}

function evaluateSwitch(mission, s) {
  const descending = Boolean(s.descending);
  const values = [95, 82, 65, 48, 22, 10, 77, 91, 55, 18];
  const thresholds = [
    { min: 80, label: 'Alto (≥80)' },
    { min: 50, label: 'Medio (≥50)' },
    { min: 20, label: 'Bajo (≥20)' },
  ];

  const res = evalSwitch(values, thresholds, { descending });
  const passed = descending && !res.wrongAllFirst;

  return {
    passed,
    score: passed ? 98 : 15,
    metrics: [
      { label: 'Orden tramos', value: descending ? 'Descendente (80→50→20)' : 'Ascendente (20→50→80)', good: descending },
      { label: 'Trampa 1ª rama', value: res.wrongAllFirst ? 'Sí (todo cae en ≥20!)' : 'No', good: !res.wrongAllFirst },
      { label: 'En tramo Alto', value: String(res.buckets.find((b) => b.label.startsWith('Alto'))?.count ?? 0), good: passed },
    ],
    feedback: passed
      ? `Evaluando SWITCH(TRUE(), ...) de mayor a menor (≥80, ≥50, ≥20) cada valor cae en su tramo exacto.`
      : `¡Error clásico de orden! Como SWITCH evalúa en orden y se detiene en la primera condición verdadera, poner ≥20 primero atrapa también a los de ≥50 y ≥80 en la etiqueta "Bajo".`,
    hint: `En SWITCH(TRUE(), ...) con comparaciones ">= umbral", ordena siempre las ramas de mayor a menor umbral.`,
    data: { mode: 'switch', res, descending },
  };
}

function evaluateCalculate(mission, s) {
  const cfg = mission?.config || {};
  const goal = cfg.goal || 'pct-total'; // 'pct-total' | 'pct-selected' | 'keep-filter'
  const modifier = s.modifier || 'none';
  const rows = [
    { city: 'Madrid', segment: 'Hogar', amount: 400 },
    { city: 'Madrid', segment: 'Empresa', amount: 600 },
    { city: 'Sevilla', segment: 'Hogar', amount: 300 },
    { city: 'Bilbao', segment: 'Empresa', amount: 700 },
  ];

  const activeFilter = goal === 'pct-selected'
    ? { city: ['Madrid', 'Sevilla'] }
    : goal === 'keep-filter'
      ? { city: 'Madrid' }
      : { city: ['Madrid', 'Sevilla'] };

  const res = evalDAXCalculate(rows, { groupBy: 'city', activeFilter, modifier, valueCol: 'amount' });

  const validByGoal = {
    'pct-total': ['all', 'removefilters'],
    'pct-selected': ['allselected'],
    'keep-filter': ['keepfilters'],
  };
  const expectedList = cfg.validModifiers || validByGoal[goal] || ['all', 'removefilters'];
  const passed = expectedList.includes(modifier);

  return {
    passed,
    score: passed ? 98 : 25,
    metrics: [
      { label: 'Modificador', value: modifier.toUpperCase(), good: passed },
      { label: 'Suma % filas', value: `${fmtNum(res.pctSum, 1)}%`, good: passed },
      { label: 'Objetivo', value: goal, good: null },
    ],
    feedback: passed
      ? res.contextRule
      : `${res.contextRule} Para el objetivo "${goal}" necesitas: ${expectedList.join(' o ').toUpperCase()}.`,
    hint: goal === 'pct-total'
      ? `Para % sobre el total absoluto (ignorando fila y segmentadores), usa ALL() o REMOVEFILTERS().`
      : goal === 'pct-selected'
        ? `Para % sobre lo que el usuario dejó marcado en los segmentadores (sumando 100%), usa ALLSELECTED().`
        : `Para no machacar el filtro existente del visual sino cruzarlo con el nuevo filtro, usa KEEPFILTERS().`,
    data: { mode: 'calculate', res, modifier, goal },
  };
}

function evaluateRankX(mission, s) {
  const useAll = Boolean(s.useAll);
  const checkHasOneValue = Boolean(s.checkHasOneValue);
  const res = evalRankX(SAMPLE_SALES, { groupBy: 'city', useAll, checkHasOneValue });

  const passed = useAll && checkHasOneValue;

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((useAll ? 45 : 10) + (checkHasOneValue ? 40 : 10)), 10, 78),
    metrics: [
      { label: 'ALL(tabla) en RANKX', value: useAll ? 'Activo' : 'Falta (todo da 1)', good: useAll },
      { label: 'HASONEVALUE()', value: checkHasOneValue ? 'Protege Total' : 'Total muestra 1', good: checkHasOneValue },
      { label: 'Rank fila Total', value: res.totalRowRank === null ? 'BLANK()' : String(res.totalRowRank), good: res.totalRowRank === null },
    ],
    feedback: passed
      ? `RANKX(ALL(Ciudad), [Ventas]) rompe el contexto de fila para comparar todas las ciudades (1, 2, 3) y IF(HASONEVALUE(...)) oculta el rango absurdo en la fila de Total.`
      : `${res.allOnes ? 'Sin ALL() dentro de RANKX, cada fila solo se compara consigo misma y todas sacan puesto #1. ' : ''}${!checkHasOneValue ? 'Sin HASONEVALUE(), la fila Total muestra un falso rango #1.' : ''}`,
    hint: `RANKX requiere dos piezas: ALL() sobre la columna del eje para comparar entre sí, y HASONEVALUE() para devolver BLANK() en el Total.`,
    data: { mode: 'rankx', res, useAll, checkHasOneValue },
  };
}

function evaluateTransition(mission, s) {
  const cfg = mission?.config || {};
  const expr = s.expr || 'bare-sum';
  const res = evalContextTransition(SAMPLE_SALES, { groupBy: 'day', expr });
  const expectedExpr = cfg.expectedExpr;
  const passed = !res.allIdentical && (!expectedExpr || expr === expectedExpr);

  return {
    passed,
    score: passed ? 98 : 20,
    metrics: [
      { label: 'Expresión DAX', value: expr, good: passed },
      { label: 'Valores repetidos', value: res.allIdentical ? 'Sí (mismo total)' : 'No (por fila)', good: !res.allIdentical },
    ],
    feedback: passed
      ? `Al envolver la agregación en CALCULATE(...) o llamar a una [Medida], el iterador convierte el contexto de fila en contexto de filtro (transición de contexto) y calcula cada día por separado.`
      : `Con SUM() suelto dentro de un iterador o columna sin CALCULATE, no hay transición de contexto: todas las filas repiten exactamente el mismo gran total (${fmtNum(res.rows[0]?.value, 0)} €).`,
    hint: `Solo CALCULATE(...) —o invocar una [Medida] ya definida, que lleva un CALCULATE implícito— dispara la transición de contexto.`,
    data: { mode: 'transition', res, expr },
  };
}

function evaluateTime(mission, s) {
  const cfg = mission?.config || {};
  const fn = s.fn || 'TOTALYTD';
  const hasDateTable = Boolean(s.hasDateTable);
  const cutoffMonth = Math.round(clamp(s.cutoffMonth, 1, 12));

  // Serie mensual de 2 años para que YTD, QTD (trimestre = 3 meses!), MTD y SPLY funcionen de verdad
  const dailySeries = [
    { date: '2025-01-15', value: 100 }, { date: '2025-02-15', value: 110 }, { date: '2025-03-15', value: 120 },
    { date: '2025-04-15', value: 130 }, { date: '2025-05-15', value: 140 }, { date: '2025-06-15', value: 150 },
    { date: '2025-07-15', value: 160 }, { date: '2025-08-15', value: 170 }, { date: '2025-09-15', value: 180 },
    { date: '2025-10-15', value: 190 }, { date: '2025-11-15', value: 200 }, { date: '2025-12-15', value: 210 },
    { date: '2026-01-15', value: 120 }, { date: '2026-02-15', value: 135 }, { date: '2026-03-15', value: 145 },
    { date: '2026-04-15', value: 155 }, { date: '2026-05-15', value: 170 }, { date: '2026-06-15', value: 180 },
    { date: '2026-07-15', value: 195 }, { date: '2026-08-15', value: 205 }, { date: '2026-09-15', value: 215 },
    { date: '2026-10-15', value: 225 }, { date: '2026-11-15', value: 240 }, { date: '2026-12-15', value: 260 },
  ];

  const res = evalTimeIntelligence(dailySeries, { fn, cutoffMonth, hasDateTable });
  const expectedFn = cfg.expectedFn || 'TOTALQTD';
  const expectedMonth = cfg.expectedMonth;
  const passed = hasDateTable && fn === expectedFn && (!expectedMonth || cutoffMonth === expectedMonth);

  return {
    passed,
    score: passed ? 98 : clamp(Math.round((hasDateTable ? 40 : 10) + (fn === expectedFn ? 45 : 10)), 10, 78),
    metrics: [
      { label: 'Ventana calculada', value: res.periodLabel, good: fn === expectedFn },
      { label: 'Total acumulado', value: `${fmtNum(res.currentTotal, 0)} €`, good: null },
      { label: 'Mismo periodo año ant.', value: res.refTotal !== null ? `${fmtNum(res.refTotal, 0)} €` : '—', good: null },
      { label: 'Tabla fechas', value: hasDateTable ? 'Continua ✓' : 'Falta', good: hasDateTable },
    ],
    feedback: passed
      ? `${res.periodLabel}: suma ${res.monthsIncluded.length} mes(es) = ${fmtNum(res.currentTotal, 0)} € (${res.yoyPct !== null ? `+${fmtNum(res.yoyPct, 1)}% YoY` : ''}) sobre una tabla de fechas continua. Recuerda: TOTALQTD acumula siempre el trimestre (3 meses), nunca cuatrimestre.`
      : `${res.warning ? res.warning + ' ' : ''}${fn !== expectedFn ? `Elegiste ${fn} (${res.periodLabel}), pero el objetivo requiere ${expectedFn}. ` : ''}${expectedMonth && cutoffMonth !== expectedMonth ? `Sitúa el mes de corte en el mes ${expectedMonth}.` : ''}`,
    hint: `Activa primero la tabla de fechas continua. Recuerda: YTD = año hasta la fecha, QTD = trimestre de 3 meses hasta la fecha, MTD = mes, SPLY = mismo periodo año anterior.`,
    data: { mode: 'time', res, dailySeries, fn, hasDateTable, cutoffMonth },
  };
}

function renderVisual(vizEl, mission, state, evalResult) {
  const mode = getMode(mission);
  const d = evalResult?.data || {};

  if (mode === 'star') {
    const svg = renderStarDiagramSVG({
      center: 'Hechos_Ventas',
      dims: ['Producto', 'Tienda', d.hasDateTable ? 'Dim_Fecha' : 'Fecha (falta)', 'Cliente'],
      activeLinks: {
        'Fecha (falta)': d.hasDateTable ? true : 'broken',
        Dim_Fecha: true,
        Producto: d.dedupeDimKeys ? true : 'broken',
        Tienda: d.schemaMode === 'manyToMany' ? 'bidi' : true,
        Cliente: d.schemaMode === 'flat' ? 'inactive' : true,
      },
      broken: d.schemaMode === 'flat' || !d.dedupeDimKeys,
      bidi: d.schemaMode === 'manyToMany',
    });
    const bars = renderBarChartSVG({
      items: [
        { label: 'Fiabilidad %', value: d.res.filterReliability, color: d.res.ok ? 'var(--ok)' : 'var(--ml)' },
        { label: 'RAM (MB)', value: d.res.storageMB, color: d.res.storageMB <= 25 ? 'var(--bi)' : 'var(--bad)' },
      ],
      height: 225,
    });
    vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${svg}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'relations') {
    const svg = renderStarDiagramSVG({
      center: 'Ventas',
      dims: ['Producto', 'Tienda', 'Fecha'],
      activeLinks: {
        Fecha: d.activeRel ? true : 'inactive',
        Tienda: d.bidi ? 'bidi' : true,
        Producto: true,
      },
      bidi: d.bidi,
    });
    const bars = renderBarChartSVG({
      items: [
        { label: 'Ventas', value: d.res.totalSales, color: 'var(--bi)' },
        { label: 'Objetivo', value: d.res.targetTotal, color: d.grainFix ? 'var(--ok)' : 'var(--bad)' },
      ],
      unit: ' €',
      height: 225,
    });
    vizEl.innerHTML = `<div class="split-2"><div class="chart-frame">${svg}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'dates') {
    const valsByMonth = { ene: 320, feb: 480, mar: 250, abr: 410, may: 390, ago: 290, dic: 340 };
    const bars = renderBarChartSVG({
      items: d.res.monthOrder.map((m) => ({
        label: m,
        value: valsByMonth[m] || 300,
        color: d.sortByMonthNum ? 'var(--bi)' : 'var(--bad)',
      })),
      unit: ' €',
      height: 220,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'grain') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'Ventas', value: d.res.totalSales, color: 'var(--bi)' },
        { label: 'Obj. real', value: d.trueTarget, color: 'var(--ok)' },
        { label: 'Obj. mostrado', value: d.res.targetTotal, color: d.res.targetTotal > d.trueTarget ? 'var(--bad)' : 'var(--ok)' },
      ],
      unit: ' €',
      height: 215,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'userel') {
    const bars = renderBarChartSVG({
      items: d.res.byMonth.map((b) => ({
        label: b.month.slice(-2),
        value: b.total,
        color: d.useInactive ? 'var(--ok)' : 'var(--bi)',
      })),
      unit: ' €',
      height: 215,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'scd') {
    const entries = Object.entries(d.res.salesByCity || {});
    const bars = renderBarChartSVG({
      items: entries.map(([city, total]) => ({
        label: city,
        value: total,
        color: city === 'Madrid' && d.scdMode === 'type2' ? 'var(--ok)' : 'var(--bi)',
      })),
      unit: ' €',
      height: 215,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'count') {
    const bars = renderBarChartSVG({
      items: [
        { label: 'COUNTROWS', value: d.res.countRows, color: 'var(--bi)', highlight: d.fn === 'COUNTROWS' },
        { label: 'COUNTA', value: d.res.countA, color: 'var(--ml)', highlight: d.fn === 'COUNTA' },
        { label: 'COUNTBLANK', value: d.res.countBlank, color: 'var(--brass)', highlight: d.fn === 'COUNTBLANK' },
        { label: 'DISTINCTCOUNT', value: d.res.distinctCount, color: 'var(--ok)', highlight: d.fn === 'DISTINCTCOUNT' },
      ],
      height: 215,
    });
    vizEl.innerHTML = `<div class="split-2"><div>${renderDataTableHTML(d.rows, { maxRows: 8 })}</div><div class="chart-frame">${bars}</div></div>`;
    return;
  }

  if (mode === 'placement') {
    const table = [
      { Propiedad: 'Cuándo se evalúa', Valor: d.res.evaluatedAt === 'refresh' ? 'Al actualizar los datos' : d.res.evaluatedAt === 'visual' ? 'Al vuelo por cada visual' : 'Sobre tabla resumida del visual' },
      { Propiedad: 'Reacciona a segmentadores', Valor: d.res.reactsToFilter ? 'Sí' : 'No' },
      { Propiedad: 'Consume RAM en el modelo', Valor: d.res.addsModelRAM ? 'Sí (ocupa memoria)' : 'No' },
      { Propiedad: 'Válida en ejes/segmentadores', Valor: d.res.canUseVisualAxis ? 'Sí' : 'No (solo en Valores)' },
    ];
    vizEl.innerHTML = renderDataTableHTML(table, { badNulls: false });
    return;
  }

  if (mode === 'context') {
    const bars = renderBarChartSVG({
      items: [
        { label: `Mostrado (${d.filterCity})`, value: d.displayedVal, color: d.useMeasure ? 'var(--ok)' : 'var(--bad)' },
        { label: 'Total global', value: d.totalAll, color: 'var(--bi)' },
      ],
      unit: ' €',
      height: 205,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'switch') {
    const bars = renderBarChartSVG({
      items: d.res.buckets.map((b) => ({
        label: b.label,
        value: b.count,
        color: d.descending ? 'var(--ok)' : 'var(--bad)',
      })),
      height: 210,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  if (mode === 'calculate') {
    const tblRows = d.res.rows.map((r) => ({
      Ciudad: r.group,
      'Ventas filtro': `${fmtNum(r.value, 0)} €`,
      Denominador: `${fmtNum(r.totalRef, 0)} €`,
      '% calculado': `${fmtNum(r.pct, 1)}%`,
    }));
    vizEl.innerHTML = renderDataTableHTML(tblRows, { highlightCols: ['% calculado'], badNulls: false });
    return;
  }

  if (mode === 'rankx') {
    const tblRows = d.res.rows.map((r) => ({
      Ciudad: r.group,
      Ventas: `${fmtNum(r.value, 0)} €`,
      Rango: `#${r.rank}`,
    }));
    tblRows.push({
      Ciudad: 'TOTAL',
      Ventas: `${fmtNum(d.res.rows.reduce((a, r) => a + r.value, 0), 0)} €`,
      Rango: d.res.totalRowRank === null ? 'BLANK (oculto ✓)' : `#${d.res.totalRowRank}`,
    });
    vizEl.innerHTML = renderDataTableHTML(tblRows, { highlightCols: ['Rango'], badNulls: false });
    return;
  }

  if (mode === 'transition') {
    const bars = renderBarChartSVG({
      items: d.res.rows.map((r) => ({
        label: r.group,
        value: r.value,
        color: d.res.allIdentical ? 'var(--bad)' : 'var(--ok)',
      })),
      unit: ' €',
      height: 210,
    });
    vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
    return;
  }

  // time
  const monthNames = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const incSet = new Set(d.res.monthsIncluded || []);
  const yr2026 = d.dailySeries.filter((r) => r.date.startsWith('2026-'));
  const bars = renderBarChartSVG({
    items: yr2026.map((r, i) => ({
      label: monthNames[i],
      value: r.value,
      color: incSet.has(i + 1) ? (d.hasDateTable ? 'var(--ok)' : 'var(--brass)') : 'var(--border-strong)',
      highlight: i + 1 === d.cutoffMonth,
    })),
    unit: ' €',
    height: 215,
  });
  vizEl.innerHTML = `<div class="chart-frame">${bars}</div>`;
}

function renderControlsHTML(mission, state) {
  const mode = getMode(mission);

  if (mode === 'star') {
    const schemas = [
      { v: 'flat', t: 'Tabla plana única', d: 'Todo repetido' },
      { v: 'star', t: 'Esquema en Estrella', d: 'Hechos + Dims 1→*' },
      { v: 'snowflake', t: 'Copo de nieve', d: 'Dims encadenadas' },
      { v: 'manyToMany', t: 'Muchos a muchos', d: 'Rutas ambiguas' },
    ];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Topología del modelo</span></div>
          <div class="choice-grid">
            ${schemas.map((s) => `<button type="button" class="choice-btn ${state.schemaMode === s.v ? 'active' : ''}" data-choice="schemaMode" data-value="${s.v}"><strong>${s.t}</strong><span class="muted">${s.d}</span></button>`).join('')}
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Higiene dimensional</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.hasDateTable ? 'active' : ''}" data-toggle="hasDateTable">${state.hasDateTable ? '✓ Tabla de fechas dedicada' : '○ Sin tabla de fechas'}</button>
            <button type="button" class="choice-btn ${state.dedupeDimKeys ? 'active' : ''}" data-toggle="dedupeDimKeys">${state.dedupeDimKeys ? '✓ Claves únicas en dimensiones' : '○ Claves duplicadas en dim'}</button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'relations') {
    const stores = ['ALL', 'T1', 'T2', 'T3'];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Reglas de relación</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.activeRel ? 'active' : ''}" data-toggle="activeRel">${state.activeRel ? '✓ Relación pedido activa' : '○ Relación principal inactiva'}</button>
            <button type="button" class="choice-btn ${!state.bidi ? 'active' : ''}" data-toggle="bidi">${state.bidi ? '⚠ Filtro bidireccional' : '✓ Dirección única (1→*)'}</button>
            <button type="button" class="choice-btn ${state.dateTableSorted ? 'active' : ''}" data-toggle="dateTableSorted">${state.dateTableSorted ? '✓ Mes ordenado por nº' : '○ Mes alfabético'}</button>
            <button type="button" class="choice-btn ${state.grainFix ? 'active' : ''}" data-toggle="grainFix">${state.grainFix ? '✓ Granularidad separada' : '○ Objetivo repetido'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Probar filtro de tienda</span></div>
          <div class="choice-grid">
            ${stores.map((st) => `<button type="button" class="choice-btn ${state.filterStore === st ? 'active' : ''}" data-choice="filterStore" data-value="${st}"><strong>${st === 'ALL' ? 'Todas' : st}</strong></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'dates') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Configuración de calendario</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.hasDateTable ? 'active' : ''}" data-toggle="hasDateTable">${state.hasDateTable ? '✓ Tabla de fechas continua marcada' : '○ Sin tabla de fechas'}</button>
          <button type="button" class="choice-btn ${state.sortByMonthNum ? 'active' : ''}" data-toggle="sortByMonthNum">${state.sortByMonthNum ? '✓ Ordenar Mes por Nº de Mes' : '○ Ordenar alfabético (abr, ago...)'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'grain') {
    const opts = [
      { v: 'monthly-repeat', t: 'Repetir objetivo mensual en cada venta', d: 'Mezcla granos distintos' },
      { v: 'split-target', t: 'Separar tabla Objetivos por mes/tienda', d: 'Cada hecho en su grano' },
      { v: 'bridge-table', t: 'Tabla puente / esquema en estrella común', d: 'Relación limpia por dimensión' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Diseño de granularidad</span></div>
        <div class="choice-grid">
          ${opts.map((o) => `<button type="button" class="choice-btn ${state.granularity === o.v ? 'active' : ''}" data-choice="granularity" data-value="${o.v}"><strong>${o.t}</strong><span class="muted">${o.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'userel') {
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Campo de fecha objetivo</span></div>
          <div class="choice-grid">
            <button type="button" class="choice-btn ${state.dateField === 'orderDate' ? 'active' : ''}" data-choice="dateField" data-value="orderDate"><strong>orderDate (Pedido)</strong></button>
            <button type="button" class="choice-btn ${state.dateField === 'shipDate' ? 'active' : ''}" data-choice="dateField" data-value="shipDate"><strong>shipDate (Envío)</strong></button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Activación en medida DAX</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.useInactive ? 'active' : ''}" data-toggle="useInactive">${state.useInactive ? '✓ USERELATIONSHIP(...) activa' : '○ Usar relación por defecto'}</button>
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'scd') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Estrategia de dimensión lentamente cambiante (SCD)</span></div>
        <div class="choice-grid">
          <button type="button" class="choice-btn ${state.scdMode === 'type1' ? 'active' : ''}" data-choice="scdMode" data-value="type1"><strong>SCD Tipo 1</strong><span class="muted">Sobrescribe ciudad pasada</span></button>
          <button type="button" class="choice-btn ${state.scdMode === 'type2' ? 'active' : ''}" data-choice="scdMode" data-value="type2"><strong>SCD Tipo 2</strong><span class="muted">Versiona con fecha vigencia</span></button>
        </div>
      </div>
    `;
  }

  if (mode === 'count') {
    const fns = [
      { v: 'COUNTROWS', t: 'COUNTROWS(Tabla)', d: 'Cuenta todas las filas' },
      { v: 'COUNTA', t: 'COUNTA(Columna)', d: 'Cuenta no vacíos' },
      { v: 'COUNTBLANK', t: 'COUNTBLANK(Columna)', d: 'Cuenta vacíos' },
      { v: 'DISTINCTCOUNT', t: 'DISTINCTCOUNT(Columna)', d: 'Únicos (incl. BLANK)' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Función de conteo DAX</span></div>
        <div class="choice-grid">
          ${fns.map((f) => `<button type="button" class="choice-btn ${state.fn === f.v ? 'active' : ''}" data-choice="fn" data-value="${f.v}"><strong>${f.t}</strong><span class="muted">${f.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'placement') {
    const kinds = [
      { v: 'column', t: 'Columna calculada', d: 'Se calcula al actualizar datos' },
      { v: 'measure', t: 'Medida DAX', d: 'Se calcula por visual según filtros' },
      { v: 'visual', t: 'Cálculo visual', d: 'Sobre matriz del gráfico' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Dónde colocar el cálculo</span></div>
        <div class="choice-grid">
          ${kinds.map((k) => `<button type="button" class="choice-btn ${state.kind === k.v ? 'active' : ''}" data-choice="kind" data-value="${k.v}"><strong>${k.t}</strong><span class="muted">${k.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'context') {
    const cities = ['Todas', 'Madrid', 'Sevilla', 'Bilbao'];
    return `
      <div class="controls-grid">
        <div class="control-group">
          <div class="control-label"><span>Tipo de expresión</span></div>
          <div class="toggle-group">
            <button type="button" class="choice-btn ${state.useMeasure ? 'active' : ''}" data-toggle="useMeasure">${state.useMeasure ? '✓ Medida dinámica (Contexto filtro)' : '○ Valor estático sin contexto'}</button>
          </div>
        </div>
        <div class="control-group">
          <div class="control-label"><span>Segmentador Ciudad</span></div>
          <div class="choice-grid">
            ${cities.map((c) => `<button type="button" class="choice-btn ${state.filterCity === c ? 'active' : ''}" data-choice="filterCity" data-value="${c}"><strong>${c}</strong></button>`).join('')}
          </div>
        </div>
      </div>
    `;
  }

  if (mode === 'switch') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Orden de condiciones en SWITCH(TRUE(), ...)</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.descending ? 'active' : ''}" data-toggle="descending">
            ${state.descending ? '✓ Descendente: ≥80 primero, luego ≥50, luego ≥20' : '○ Ascendente: ≥20 primero (trampa!)'}
          </button>
        </div>
      </div>
    `;
  }

  if (mode === 'calculate') {
    const mods = [
      { v: 'none', t: 'Sin modificador', d: 'Conserva filtro de fila' },
      { v: 'all', t: 'ALL()', d: 'Quita fila y segmentadores' },
      { v: 'removefilters', t: 'REMOVEFILTERS()', d: 'Limpia filtros (= ALL)' },
      { v: 'allselected', t: 'ALLSELECTED()', d: 'Respeta segmentador externo' },
      { v: 'keepfilters', t: 'KEEPFILTERS()', d: 'Intersecta sin sobrescribir' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Modificador dentro de CALCULATE(...)</span></div>
        <div class="choice-grid">
          ${mods.map((m) => `<button type="button" class="choice-btn ${state.modifier === m.v ? 'active' : ''}" data-choice="modifier" data-value="${m.v}"><strong>${m.t}</strong><span class="muted">${m.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  if (mode === 'rankx') {
    return `
      <div class="control-group">
        <div class="control-label"><span>Piezas de RANKX limpio</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.useAll ? 'active' : ''}" data-toggle="useAll">${state.useAll ? '✓ Usar ALL(Ciudad) dentro de RANKX' : '○ Sin ALL() (todas salen #1)'}</button>
          <button type="button" class="choice-btn ${state.checkHasOneValue ? 'active' : ''}" data-toggle="checkHasOneValue">${state.checkHasOneValue ? '✓ Proteger Total con HASONEVALUE()' : '○ Sin HASONEVALUE() en Total'}</button>
        </div>
      </div>
    `;
  }

  if (mode === 'transition') {
    const exprs = [
      { v: 'bare-sum', t: 'SUM(Ventas[Importe]) suelto', d: 'Sin transición de contexto' },
      { v: 'calculate-sum', t: 'CALCULATE(SUM(Ventas[Importe]))', d: 'Transición explícita' },
      { v: 'measure-sumx', t: 'Invocar [Total Ventas] (Medida)', d: 'CALCULATE implícito' },
    ];
    return `
      <div class="control-group">
        <div class="control-label"><span>Expresión dentro del iterador / columna</span></div>
        <div class="choice-grid">
          ${exprs.map((e) => `<button type="button" class="choice-btn ${state.expr === e.v ? 'active' : ''}" data-choice="expr" data-value="${e.v}"><strong>${e.t}</strong><span class="muted">${e.d}</span></button>`).join('')}
        </div>
      </div>
    `;
  }

  // time
  const fns = [
    { v: 'TOTALYTD', t: 'TOTALYTD', d: 'Año hasta fecha' },
    { v: 'TOTALQTD', t: 'TOTALQTD', d: 'Trimestre (3 meses)' },
    { v: 'TOTALMTD', t: 'TOTALMTD', d: 'Mes hasta fecha' },
    { v: 'SPLY', t: 'SAMEPERIODLASTYEAR', d: 'Mismo periodo año ant.' },
  ];
  return `
    <div class="controls-grid">
      <div class="control-group">
        <div class="control-label"><span>Función de inteligencia de tiempo</span></div>
        <div class="choice-grid">
          ${fns.map((f) => `<button type="button" class="choice-btn ${state.fn === f.v ? 'active' : ''}" data-choice="fn" data-value="${f.v}"><strong>${f.t}</strong><span class="muted">${f.d}</span></button>`).join('')}
        </div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Mes de corte</span><span class="control-value" data-val-for="cutoffMonth">Mes ${Math.round(state.cutoffMonth)}</span></div>
        <div class="slider-row"><input type="range" data-field="cutoffMonth" min="1" max="12" step="1" value="${state.cutoffMonth}"></div>
      </div>
      <div class="control-group">
        <div class="control-label"><span>Requisito de calendario</span></div>
        <div class="toggle-group">
          <button type="button" class="choice-btn ${state.hasDateTable ? 'active' : ''}" data-toggle="hasDateTable">${state.hasDateTable ? '✓ Tabla de fechas continua marcada' : '○ Sin tabla de fechas'}</button>
        </div>
      </div>
    </div>
  `;
}

function bindEvents(container) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    inp.addEventListener('input', () => {
      const val = Number(inp.value);
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = `Mes ${Math.round(val)}`;
      container._onChange?.({ [field]: val });
    });
    inp.addEventListener('change', () => {
      container._onChange?.({ [field]: Number(inp.value) });
    });
  });

  container.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.addEventListener('click', () => {
      container._onChange?.({ [btn.dataset.choice]: btn.dataset.value });
    });
  });

  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const field = btn.dataset.toggle;
      container._onChange?.({ [field]: !container._latestState?.[field] });
    });
  });
}

function syncControls(container, state) {
  container.querySelectorAll('input[type="range"][data-field]').forEach((inp) => {
    const field = inp.dataset.field;
    if (state[field] !== undefined) {
      inp.value = String(state[field]);
      const badge = container.querySelector(`[data-val-for="${field}"]`);
      if (badge) badge.textContent = `Mes ${Math.round(state[field])}`;
    }
  });
  container.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.classList.toggle('active', state[btn.dataset.choice] === btn.dataset.value);
  });
  container.querySelectorAll('[data-toggle]').forEach((btn) => {
    const field = btn.dataset.toggle;
    const on = Boolean(state[field]);
    const activeVisual = field === 'bidi' ? !on : on;
    btn.classList.toggle('active', activeVisual);
    const map = {
      hasDateTable: on ? '✓ Tabla de fechas continua marcada' : '○ Sin tabla de fechas',
      dedupeDimKeys: on ? '✓ Claves únicas en dimensiones' : '○ Claves duplicadas en dim',
      activeRel: on ? '✓ Relación pedido activa' : '○ Relación principal inactiva',
      bidi: on ? '⚠ Filtro bidireccional' : '✓ Dirección única (1→*)',
      dateTableSorted: on ? '✓ Mes ordenado por nº' : '○ Mes alfabético',
      grainFix: on ? '✓ Granularidad separada' : '○ Objetivo repetido',
      sortByMonthNum: on ? '✓ Ordenar Mes por Nº de Mes' : '○ Ordenar alfabético (abr, ago...)',
      useInactive: on ? '✓ USERELATIONSHIP(...) activa' : '○ Usar relación por defecto',
      useMeasure: on ? '✓ Medida dinámica (Contexto filtro)' : '○ Valor estático sin contexto',
      descending: on ? '✓ Descendente: ≥80 primero, luego ≥50, luego ≥20' : '○ Ascendente: ≥20 primero (trampa!)',
      useAll: on ? '✓ Usar ALL(Ciudad) dentro de RANKX' : '○ Sin ALL() (todas salen #1)',
      checkHasOneValue: on ? '✓ Proteger Total con HASONEVALUE()' : '○ Sin HASONEVALUE() en Total',
    };
    if (map[field]) btn.textContent = map[field];
  });
}

export default {
  id: 'dax-schema-lab',
  label: 'Estrella y Forja DAX',
  getDefaults,
  evaluate(mission, state) {
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    switch (mode) {
      case 'relations': return evaluateRelations(mission, merged);
      case 'dates': return evaluateDates(mission, merged);
      case 'grain': return evaluateGrain(mission, merged);
      case 'userel': return evaluateUserel(mission, merged);
      case 'scd': return evaluateSCD(mission, merged);
      case 'count': return evaluateCount(mission, merged);
      case 'placement': return evaluatePlacement(mission, merged);
      case 'context': return evaluateContext(mission, merged);
      case 'switch': return evaluateSwitch(mission, merged);
      case 'calculate': return evaluateCalculate(mission, merged);
      case 'rankx': return evaluateRankX(mission, merged);
      case 'transition': return evaluateTransition(mission, merged);
      case 'time': return evaluateTime(mission, merged);
      default: return evaluateStar(mission, merged);
    }
  },
  render(container, mission, state, evalResult, onChange) {
    if (!container) return;
    const mode = getMode(mission);
    const merged = { ...getDefaults(mission), ...(state || {}) };
    const renderKey = `${mission?.id || 'default'}::${mode}`;
    container._onChange = onChange;
    container._latestState = merged;

    if (container.dataset.renderKey !== renderKey) {
      container.dataset.renderKey = renderKey;
      container.innerHTML = `
        <div data-role="controls">${renderControlsHTML(mission, merged)}</div>
        <div data-role="viz"></div>
      `;
      bindEvents(container);
    } else {
      syncControls(container, merged);
    }

    const vizEl = container.querySelector('[data-role="viz"]');
    if (vizEl) renderVisual(vizEl, mission, merged, evalResult);
  },
};
