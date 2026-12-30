// Motor tabular, Power Query, modelado en estrella y DAX real para SOLSTICIO · Archipiélago de Datos
// Cálculo determinista en memoria (ESM puro, sin dependencias externas).

const MONTH_NAMES_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?)?$/;
const DMY_DATE_RE = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;
const YMD_SLASH_RE = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/;

const NON_NEGATIVE_COL_RE = /^(amount|sales|revenue|price|cost|qty|quantity|units|age|importe|ventas|precio|cantidad|unidades|edad|ingresos|churn|kwh|power|total|valor|value)$/i;
const PCT_COL_RE = /(pct|percent|porcentaje|tasa|rate)/i;
const DATE_COL_RE = /(date|fecha)/i;
const AGE_COL_RE = /^(age|edad)$/i;

const SENTINEL_NULLS = new Set([
  'n/a', 'na', 'null', 'none', 'sin dato', 'sin datos', 'nan', '-', '--', '?', 'err', 'error', '#n/a',
]);

const TYPO_MAP = new Map([
  ['madird', 'Madrid'],
  ['madrd', 'Madrid'],
  ['madrdi', 'Madrid'],
  ['bacerlona', 'Barcelona'],
  ['barceloan', 'Barcelona'],
  ['bracelona', 'Barcelona'],
  ['sevilaa', 'Sevilla'],
  ['sevila', 'Sevilla'],
  ['sevilal', 'Sevilla'],
  ['valnecia', 'Valencia'],
  ['valecia', 'Valencia'],
  ['valenca', 'Valencia'],
  ['bilabo', 'Bilbao'],
  ['bibao', 'Bilbao'],
  ['mlaga', 'Málaga'],
  ['malga', 'Málaga'],
  ['malaga', 'Málaga'],
  ['zaragosa', 'Zaragoza'],
  ['zaragza', 'Zaragoza'],
  ['a coruna', 'A Coruña'],
  ['coruna', 'A Coruña'],
  ['solra', 'Solar'],
  ['soar', 'Solar'],
  ['eolica', 'Eólica'],
  ['eoilca', 'Eólica'],
  ['hidroelectica', 'Hidroeléctrica'],
  ['bateria', 'Batería'],
  ['baterias', 'Baterías'],
  ['emprsa', 'Empresa'],
  ['empreas', 'Empresa'],
  ['hgoar', 'Hogar'],
  ['hoagr', 'Hogar'],
  ['cliete', 'Cliente'],
  ['clente', 'Cliente'],
  ['efectiv', 'Efectivo'],
  ['tarjet', 'Tarjeta'],
  ['tranferencia', 'Transferencia'],
  ['unknow', 'Desconocido'],
]);

function isNullish(v) {
  return v === null || v === undefined || v === '' || (typeof v === 'number' && Number.isNaN(v));
}

function round(n, decimals = 4) {
  if (!Number.isFinite(n)) return 0;
  const f = 10 ** decimals;
  const res = Math.round((n + Number.EPSILON) * f) / f;
  return Object.is(res, -0) ? 0 : res;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function mean(nums) {
  if (!nums.length) return 0;
  let sum = 0;
  for (let i = 0; i < nums.length; i++) sum += nums[i];
  return sum / nums.length;
}

function popStd(nums, avg = mean(nums)) {
  if (nums.length < 2) return 0;
  let acc = 0;
  for (let i = 0; i < nums.length; i++) {
    const d = nums[i] - avg;
    acc += d * d;
  }
  return Math.sqrt(acc / nums.length);
}

function medianSorted(sorted) {
  const n = sorted.length;
  if (!n) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function quantileSorted(sorted, p) {
  if (!sorted.length) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = clamp(p, 0, 1) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo] + (sorted[hi] - sorted[lo]) * frac;
}

function getColumns(rows) {
  const cols = [];
  const seen = new Set();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || typeof row !== 'object') continue;
    const keys = Object.keys(row);
    for (let j = 0; j < keys.length; j++) {
      const k = keys[j];
      if (!seen.has(k)) {
        seen.add(k);
        cols.push(k);
      }
    }
  }
  return cols;
}

function parseDateParts(raw) {
  if (isNullish(raw)) return null;
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return {
      year: raw.getUTCFullYear(),
      month: raw.getUTCMonth() + 1,
      day: raw.getUTCDate(),
    };
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const d = new Date(raw);
    if (!Number.isNaN(d.getTime())) {
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
    }
    return null;
  }
  const s = String(raw).trim();
  let y = 0;
  let m = 0;
  let day = 0;
  let match = s.match(YMD_SLASH_RE);
  if (match) {
    y = Number(match[1]);
    m = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = s.match(DMY_DATE_RE);
    if (match) {
      day = Number(match[1]);
      m = Number(match[2]);
      y = Number(match[3]);
    } else if (ISO_DATE_RE.test(s)) {
      y = Number(s.slice(0, 4));
      m = Number(s.slice(5, 7));
      day = Number(s.slice(8, 10));
    } else {
      const t = Date.parse(s);
      if (Number.isNaN(t)) return null;
      const d = new Date(t);
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
    }
  }
  if (m < 1 || m > 12 || day < 1 || day > 31 || y < 1000 || y > 9999) return null;
  const check = new Date(Date.UTC(y, m - 1, day));
  if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== m || check.getUTCDate() !== day) {
    return null;
  }
  return { year: y, month: m, day };
}

function formatISODate(parts) {
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  return `${parts.year}-${mm}-${dd}`;
}

function inferColumnType(values) {
  let hasNumber = false;
  let hasBoolean = false;
  let hasDate = false;
  let hasString = false;
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (isNullish(v)) continue;
    if (typeof v === 'boolean') hasBoolean = true;
    else if (typeof v === 'number' && Number.isFinite(v)) hasNumber = true;
    else if (v instanceof Date && !Number.isNaN(v.getTime())) hasDate = true;
    else if (typeof v === 'string' && ISO_DATE_RE.test(v.trim()) && parseDateParts(v) !== null) hasDate = true;
    else hasString = true;
  }
  const activeKinds = [hasNumber, hasBoolean, hasDate, hasString].filter(Boolean).length;
  if (activeKinds === 0) return 'empty';
  if (activeKinds > 1) return hasString ? 'string' : 'mixed';
  if (hasNumber) return 'number';
  if (hasBoolean) return 'boolean';
  if (hasDate) return 'date';
  return 'string';
}

function pickAmountField(rows, preferred, excludeKey = null) {
  const cols = getColumns(rows);
  if (preferred && cols.includes(preferred)) return preferred;
  const candidates = [
    'amount', 'sales', 'value', 'revenue', 'total', 'importe', 'ventas', 'valor', 'churn', 'metric',
  ];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (c !== excludeKey && cols.includes(c)) return c;
  }
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (c === excludeKey) continue;
    const sample = rows.map((r) => r?.[c]);
    if (inferColumnType(sample) === 'number') return c;
  }
  return null;
}

function toTitleCase(str) {
  return String(str)
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((word) => {
      if (!word) return word;
      return word.charAt(0).toLocaleUpperCase('es-ES') + word.slice(1).toLocaleLowerCase('es-ES');
    })
    .join(' ');
}

function rowSignature(row, cols) {
  const norm = {};
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    const v = row?.[c];
    norm[c] = v === undefined ? null : v instanceof Date ? v.toISOString() : v;
  }
  return JSON.stringify(norm);
}

function countTableIssues(rows) {
  if (!rows.length) return 0;
  const cols = getColumns(rows);
  let issues = 0;
  const seenRows = new Set();
  const colCaseVariants = new Map();

  for (let i = 0; i < cols.length; i++) {
    colCaseVariants.set(cols[i], new Map());
  }

  for (let r = 0; r < rows.length; r++) {
    const row = rows[r] || {};
    const sig = rowSignature(row, cols);
    if (seenRows.has(sig)) issues++;
    else seenRows.add(sig);

    for (let c = 0; c < cols.length; c++) {
      const col = cols[c];
      const v = row[col];
      if (isNullish(v)) {
        issues++;
        continue;
      }
      if (typeof v === 'string') {
        const trimmed = v.trim();
        if (v !== trimmed || /\s{2,}/.test(v)) issues++;
        const low = trimmed.toLocaleLowerCase('es-ES');
        if (SENTINEL_NULLS.has(low) || TYPO_MAP.has(low)) issues++;
        if (DATE_COL_RE.test(col) && parseDateParts(trimmed) === null) issues++;
        if (!ISO_DATE_RE.test(trimmed)) {
          const map = colCaseVariants.get(col);
          if (!map.has(low)) map.set(low, new Set());
          map.get(low).add(trimmed);
        }
      } else if (typeof v === 'number') {
        if (NON_NEGATIVE_COL_RE.test(col) && v < 0) issues++;
        if (AGE_COL_RE.test(col) && (v < 0 || v > 120)) issues++;
        if (PCT_COL_RE.test(col) && (v < 0 || v > 100)) issues++;
      }
    }
  }

  for (const map of colCaseVariants.values()) {
    for (const variants of map.values()) {
      if (variants.size > 1) issues += variants.size - 1;
    }
  }

  return issues;
}

function getRowDateParts(row, dateField) {
  if (!row) return null;
  if (dateField && row[dateField] !== undefined) {
    const p = parseDateParts(row[dateField]);
    if (p) return p;
  }
  if (row.month !== undefined && Number.isFinite(Number(row.month))) {
    const m = Math.floor(Number(row.month));
    if (m >= 1 && m <= 12) {
      const y = Number.isFinite(Number(row.year)) ? Math.floor(Number(row.year)) : null;
      return { year: y, month: m, day: Number.isFinite(Number(row.day)) ? Math.floor(Number(row.day)) : 1 };
    }
  }
  return parseDateParts(row.date ?? row.orderDate ?? row.shipDate ?? row.fecha);
}

// -----------------------------------------------------------------------------
// 1. Preparación de tablas (Power Query)
// -----------------------------------------------------------------------------

export function profileTable(rows = []) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const rowCount = safeRows.length;
  const colNames = getColumns(safeRows);
  const columns = colNames.map((name) => {
    const values = safeRows.map((r) => r?.[name]);
    let nullCount = 0;
    const nonNull = [];
    const uniqueSet = new Set();
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (isNullish(v)) {
        nullCount++;
      } else {
        nonNull.push(v);
        uniqueSet.add(v instanceof Date ? v.toISOString() : v);
      }
    }
    const type = inferColumnType(values);
    const uniqueCount = uniqueSet.size;
    const duplicateKeys = nonNull.length - uniqueCount;
    let outliers = 0;
    if (type === 'number') {
      const nums = nonNull.filter((v) => typeof v === 'number' && Number.isFinite(v));
      if (nums.length >= 4) {
        const sorted = nums.slice().sort((a, b) => a - b);
        const q1 = quantileSorted(sorted, 0.25);
        const q3 = quantileSorted(sorted, 0.75);
        const iqr = q3 - q1;
        const lo = q1 - 1.5 * iqr;
        const hi = q3 + 1.5 * iqr;
        for (let i = 0; i < nums.length; i++) {
          if (nums[i] < lo || nums[i] > hi) outliers++;
        }
      }
    }
    return {
      name,
      type,
      nullCount,
      nullPct: rowCount === 0 ? 0 : round((nullCount / rowCount) * 100, 2),
      uniqueCount,
      duplicateKeys,
      outliers,
    };
  });

  return {
    rowCount,
    colCount: colNames.length,
    columns,
  };
}

export function transformTextDate(
  rows = [],
  { op = 'left', col = 'code', start = 0, len = 3, outCol = 'extracted' } = {},
) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const sIdx = Math.max(0, Math.floor(Number(start) || 0));
  const length = Math.max(0, Math.floor(Number(len) || 0));

  return safeRows.map((row) => {
    const raw = row?.[col];
    let extracted = null;
    if (!isNullish(raw)) {
      if (op === 'date') {
        const parts = parseDateParts(raw);
        extracted = parts ? formatISODate(parts) : null;
      } else {
        const str = String(raw);
        if (op === 'left') extracted = str.slice(0, length);
        else if (op === 'mid') extracted = str.slice(sIdx, sIdx + length);
        else if (op === 'right') extracted = length === 0 ? '' : str.slice(-length);
        else extracted = str;
      }
    }
    return { ...row, [outCol]: extracted };
  });
}

export function runPowerQuerySteps(rows = [], steps = []) {
  let current = (Array.isArray(rows) ? rows : []).map((r) => ({ ...r }));
  const cols = getColumns(current);
  const initialIssues = countTableIssues(current);
  const stepLog = [];
  const safeSteps = Array.isArray(steps) ? steps : [];

  for (let s = 0; s < safeSteps.length; s++) {
    const step = safeSteps[s];
    const rowsBefore = current.length;

    if (step === 'trim') {
      current = current.map((row) => {
        const next = { ...row };
        for (const k of Object.keys(next)) {
          if (typeof next[k] === 'string') next[k] = next[k].trim().replace(/\s+/g, ' ');
        }
        return next;
      });
    } else if (step === 'upper') {
      current = current.map((row) => {
        const next = { ...row };
        for (const k of Object.keys(next)) {
          if (typeof next[k] === 'string') next[k] = next[k].trim().toLocaleUpperCase('es-ES');
        }
        return next;
      });
    } else if (step === 'title') {
      current = current.map((row) => {
        const next = { ...row };
        for (const k of Object.keys(next)) {
          if (typeof next[k] === 'string' && !ISO_DATE_RE.test(next[k].trim())) {
            next[k] = toTitleCase(next[k]);
          }
        }
        return next;
      });
    } else if (step === 'dedupe') {
      const seen = new Set();
      const deduped = [];
      const rowCols = getColumns(current);
      for (let i = 0; i < current.length; i++) {
        const sig = rowSignature(current[i], rowCols);
        if (!seen.has(sig)) {
          seen.add(sig);
          deduped.push(current[i]);
        }
      }
      current = deduped;
    } else if (step === 'replace-typos') {
      current = current.map((row) => {
        const next = { ...row };
        for (const k of Object.keys(next)) {
          if (typeof next[k] === 'string') {
            const trimmed = next[k].trim();
            const low = trimmed.toLocaleLowerCase('es-ES');
            if (SENTINEL_NULLS.has(low)) next[k] = null;
            else if (TYPO_MAP.has(low)) next[k] = TYPO_MAP.get(low);
          }
        }
        return next;
      });
    } else if (step === 'filter-valid') {
      current = current.filter((row) => {
        for (const k of Object.keys(row)) {
          const v = row[k];
          if (isNullish(v)) continue;
          if (typeof v === 'number') {
            if (NON_NEGATIVE_COL_RE.test(k) && v < 0) return false;
            if (AGE_COL_RE.test(k) && (v < 0 || v > 120)) return false;
            if (PCT_COL_RE.test(k) && (v < 0 || v > 100)) return false;
          } else if (typeof v === 'string' && DATE_COL_RE.test(k)) {
            if (parseDateParts(v) === null) return false;
          }
        }
        return true;
      });
    } else if (step === 'drop-nulls') {
      const rowCols = cols.length ? cols : getColumns(current);
      current = current.filter((row) => {
        for (let i = 0; i < rowCols.length; i++) {
          if (isNullish(row[rowCols[i]])) return false;
        }
        return true;
      });
    }

    const issuesLeft = countTableIssues(current);
    stepLog.push({
      step,
      rowsBefore,
      rowsAfter: current.length,
      issuesLeft,
    });
  }

  const finalIssues = countTableIssues(current);
  let cleanScore = 100;
  if (current.length === 0 && (Array.isArray(rows) ? rows.length : 0) > 0) {
    cleanScore = 0;
  } else if (finalIssues > 0) {
    const denom = Math.max(initialIssues + 1, current.length * Math.max(cols.length, 1) * 0.5, 1);
    cleanScore = clamp(Math.round(100 * (1 - finalIssues / denom)), 0, 99);
  }

  return {
    rows: current,
    stepLog,
    cleanScore,
  };
}

export function unpivotTable(
  rows = [],
  idCols = [],
  valueCols = [],
  { attrName = 'Mes', valName = 'Valor' } = {},
) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const ids = Array.isArray(idCols) ? idCols : [];
  const idSet = new Set(ids);
  const vals = Array.isArray(valueCols) && valueCols.length
    ? valueCols
    : getColumns(safeRows).filter((c) => !idSet.has(c));

  const out = [];
  for (let i = 0; i < safeRows.length; i++) {
    const src = safeRows[i] || {};
    const base = {};
    for (let j = 0; j < ids.length; j++) {
      const idCol = ids[j];
      base[idCol] = Object.prototype.hasOwnProperty.call(src, idCol) && src[idCol] !== undefined ? src[idCol] : null;
    }
    for (let k = 0; k < vals.length; k++) {
      const vc = vals[k];
      out.push({
        ...base,
        [attrName]: vc,
        [valName]: Object.prototype.hasOwnProperty.call(src, vc) && src[vc] !== undefined ? src[vc] : null,
      });
    }
  }

  return {
    rows: out,
    rowCount: out.length,
    colCount: ids.length + 2,
  };
}

export function appendTables(tableA = [], tableB = []) {
  const a = Array.isArray(tableA) ? tableA : [];
  const b = Array.isArray(tableB) ? tableB : [];
  const colsA = getColumns(a);
  const colsB = getColumns(b);
  const setA = new Set(colsA);
  const setB = new Set(colsB);

  const matchedColumns = colsA.filter((c) => setB.has(c));
  const onlyInA = colsA.filter((c) => !setB.has(c));
  const onlyInB = colsB.filter((c) => !setA.has(c));
  const columns = [...colsA, ...onlyInB];

  let filledNulls = 0;
  const rows = [];
  const pushTable = (tbl) => {
    for (let i = 0; i < tbl.length; i++) {
      const src = tbl[i] || {};
      const next = {};
      for (let c = 0; c < columns.length; c++) {
        const col = columns[c];
        if (Object.prototype.hasOwnProperty.call(src, col) && src[col] !== undefined) {
          next[col] = src[col];
        } else {
          next[col] = null;
          filledNulls++;
        }
      }
      rows.push(next);
    }
  };

  pushTable(a);
  pushTable(b);

  return {
    rows,
    columns,
    filledNulls,
    matchedColumns,
    onlyInA,
    onlyInB,
  };
}

export function mergeTables(left = [], right = [], key, joinType = 'left') {
  const lRows = Array.isArray(left) ? left : [];
  const rRows = Array.isArray(right) ? right : [];
  const lCols = getColumns(lRows);
  const rCols = getColumns(rRows);
  const lColSet = new Set(lCols);
  const rNonKeyCols = rCols.filter((c) => c !== key);

  const rightIndex = new Map();
  for (let i = 0; i < rRows.length; i++) {
    const r = rRows[i];
    const k = r?.[key];
    if (!rightIndex.has(k)) rightIndex.set(k, []);
    rightIndex.get(k).push(r);
  }

  const leftIndex = new Map();
  for (let i = 0; i < lRows.length; i++) {
    const l = lRows[i];
    const k = l?.[key];
    if (!leftIndex.has(k)) leftIndex.set(k, []);
    leftIndex.get(k).push({ row: l, idx: i });
  }

  const combine = (lObj, rObj) => {
    const out = {};
    for (let i = 0; i < lCols.length; i++) {
      const c = lCols[i];
      out[c] = lObj && Object.prototype.hasOwnProperty.call(lObj, c) && lObj[c] !== undefined ? lObj[c] : null;
    }
    if (lObj === null && rObj) {
      out[key] = rObj[key];
    }
    for (let i = 0; i < rNonKeyCols.length; i++) {
      const c = rNonKeyCols[i];
      const targetName = lColSet.has(c) ? `${c}_right` : c;
      out[targetName] = rObj && Object.prototype.hasOwnProperty.call(rObj, c) && rObj[c] !== undefined ? rObj[c] : null;
    }
    return out;
  };

  const metricCol = pickAmountField(lRows, null, key);
  const includedLeftIndices = new Set();
  let joinedLeftCount = 0;
  let actualSum = 0;
  let duplicateMatchFound = false;
  const rows = [];

  const emitPair = (lObj, lIdx, rObj) => {
    rows.push(combine(lObj, rObj));
    if (lIdx !== null) {
      includedLeftIndices.add(lIdx);
      joinedLeftCount++;
      if (metricCol && typeof lObj[metricCol] === 'number' && Number.isFinite(lObj[metricCol])) {
        actualSum += lObj[metricCol];
      }
    }
  };

  if (joinType === 'left') {
    for (let i = 0; i < lRows.length; i++) {
      const matches = rightIndex.get(lRows[i]?.[key]);
      if (matches && matches.length) {
        if (matches.length > 1) duplicateMatchFound = true;
        for (let m = 0; m < matches.length; m++) emitPair(lRows[i], i, matches[m]);
      } else {
        emitPair(lRows[i], i, null);
      }
    }
  } else if (joinType === 'inner') {
    for (let i = 0; i < lRows.length; i++) {
      const matches = rightIndex.get(lRows[i]?.[key]);
      if (matches && matches.length) {
        if (matches.length > 1) duplicateMatchFound = true;
        for (let m = 0; m < matches.length; m++) emitPair(lRows[i], i, matches[m]);
      }
    }
  } else if (joinType === 'right') {
    for (let j = 0; j < rRows.length; j++) {
      const rKey = rRows[j]?.[key];
      const rGroupSize = rightIndex.get(rKey)?.length || 1;
      const matches = leftIndex.get(rKey);
      if (matches && matches.length) {
        if (rGroupSize > 1) duplicateMatchFound = true;
        for (let m = 0; m < matches.length; m++) {
          emitPair(matches[m].row, matches[m].idx, rRows[j]);
        }
      } else {
        emitPair(null, null, rRows[j]);
      }
    }
  } else if (joinType === 'full') {
    for (let i = 0; i < lRows.length; i++) {
      const matches = rightIndex.get(lRows[i]?.[key]);
      if (matches && matches.length) {
        if (matches.length > 1) duplicateMatchFound = true;
        for (let m = 0; m < matches.length; m++) emitPair(lRows[i], i, matches[m]);
      } else {
        emitPair(lRows[i], i, null);
      }
    }
    for (let j = 0; j < rRows.length; j++) {
      if (!leftIndex.has(rRows[j]?.[key])) {
        emitPair(null, null, rRows[j]);
      }
    }
  } else if (joinType === 'anti') {
    for (let i = 0; i < lRows.length; i++) {
      if (!rightIndex.has(lRows[i]?.[key])) {
        emitPair(lRows[i], i, null);
      }
    }
  }

  let expectedSum = 0;
  if (metricCol) {
    for (const idx of includedLeftIndices) {
      const v = lRows[idx]?.[metricCol];
      if (typeof v === 'number' && Number.isFinite(v)) expectedSum += v;
    }
  }

  const fanOutFactor = includedLeftIndices.size === 0
    ? 1
    : round(joinedLeftCount / includedLeftIndices.size, 4);
  const duplicateExplosion = duplicateMatchFound || fanOutFactor > 1;

  return {
    rows,
    rowCount: rows.length,
    duplicateExplosion,
    fanOutFactor,
    expectedSum: round(expectedSum, 2),
    actualSum: round(actualSum, 2),
  };
}

// -----------------------------------------------------------------------------
// 2. Modelado de datos
// -----------------------------------------------------------------------------

export function validateStarSchema({
  mode = 'flat',
  hasDateTable = false,
  hasDuplicateDimKeys = false,
} = {}) {
  const issues = [];
  let redundancies = 0;
  let storageMB = 0;
  let filterReliability = 0;

  if (mode === 'star') {
    redundancies = 0;
    storageMB = 18.4;
    filterReliability = 98;
  } else if (mode === 'snowflake') {
    redundancies = 0;
    storageMB = 21.2;
    filterReliability = 88;
    issues.push('Esquema copo de nieve: encadena más uniones 1:N que un esquema en estrella y ralentiza las medidas DAX.');
  } else if (mode === 'manyToMany') {
    redundancies = 6;
    storageMB = 46.8;
    filterReliability = 42;
    issues.push('Relación muchos a muchos directa: puede introducir rutas de filtro ambiguas e inflar agregaciones.');
  } else {
    redundancies = 14;
    storageMB = 112.5;
    filterReliability = 58;
    issues.push('Tabla plana desnormalizada: repite atributos descriptivos en cada fila de hechos y dispara el consumo de RAM.');
  }

  if (!hasDateTable) {
    filterReliability -= 14;
    issues.push('Falta una tabla de fechas dedicada marcada como tal: la inteligencia de tiempo (YTD/QTD/MTD/SPLY) requiere fechas contiguas.');
  }

  if (hasDuplicateDimKeys) {
    redundancies += 4;
    storageMB += 8.5;
    filterReliability -= 25;
    issues.push('Claves duplicadas en una dimensión: rompe la cardinalidad 1:N, causa fallos de actualización o explosión de filas.');
  }

  filterReliability = clamp(Math.round(filterReliability), 0, 100);
  storageMB = round(storageMB, 1);
  const ok = mode === 'star' && hasDateTable && !hasDuplicateDimKeys;

  return {
    ok,
    redundancies,
    storageMB,
    filterReliability,
    issues,
  };
}

export function propagateFilters(
  sales = [],
  products = [],
  stores = [],
  {
    activeRel = 'orderDate',
    bidi = false,
    filterStore = null,
    filterProduct = null,
    dateTableSorted = true,
    grainMismatch = false,
  } = {},
) {
  const safeSales = Array.isArray(sales) ? sales : [];
  const safeProducts = Array.isArray(products) ? products : [];
  const safeStores = Array.isArray(stores) ? stores : [];

  const productMap = new Map();
  for (let i = 0; i < safeProducts.length; i++) {
    const p = safeProducts[i];
    const id = p?.id ?? p?.productId;
    if (id !== undefined) productMap.set(id, p);
  }

  const storeMap = new Map();
  for (let i = 0; i < safeStores.length; i++) {
    const st = safeStores[i];
    const id = st?.id ?? st?.storeId;
    if (id !== undefined) storeMap.set(id, st);
  }

  const matchesFilter = (filterVal, candidates) => {
    if (filterVal === null || filterVal === undefined || filterVal === '') return true;
    const allowed = Array.isArray(filterVal) ? filterVal : [filterVal];
    if (!allowed.length) return true;
    return candidates.some((c) => c !== undefined && allowed.includes(c));
  };

  const amountCol = pickAmountField(safeSales, null) || 'amount';

  const filtered = safeSales.filter((sale) => {
    const sId = sale?.storeId ?? sale?.store;
    const pId = sale?.productId ?? sale?.product;
    const st = storeMap.get(sId);
    const pr = productMap.get(pId);

    const storeOk = matchesFilter(filterStore, [
      sId, sale?.store, sale?.city, st?.name, st?.city, st?.store,
    ]);
    const prodOk = matchesFilter(filterProduct, [
      pId, sale?.product, sale?.category, pr?.name, pr?.category, pr?.product,
    ]);
    return storeOk && prodOk;
  });

  let totalSales = 0;
  const monthNums = new Set();
  const seenStoreIds = new Set();
  const seenProductStores = new Set();

  for (let i = 0; i < filtered.length; i++) {
    const row = filtered[i];
    const v = Number(row?.[amountCol]);
    if (Number.isFinite(v)) totalSales += v;
    const dp = getRowDateParts(row, activeRel);
    if (dp) monthNums.add(dp.month);
    const sId = row?.storeId ?? row?.store;
    if (sId !== undefined) {
      seenStoreIds.add(sId);
      seenProductStores.add(sId);
    }
  }

  const monthNames = Array.from(monthNums)
    .sort((a, b) => a - b)
    .map((m) => MONTH_NAMES_ES[m - 1] || String(m));
  const monthOrder = dateTableSorted
    ? monthNames
    : monthNames.slice().sort((a, b) => a.localeCompare(b, 'es'));

  let targetTotal = 0;
  const hasStoreTargets = safeStores.some((st) => typeof st?.target === 'number');
  if (hasStoreTargets) {
    if (grainMismatch) {
      for (let i = 0; i < filtered.length; i++) {
        const st = storeMap.get(filtered[i]?.storeId ?? filtered[i]?.store);
        targetTotal += Number(st?.target) || 0;
      }
    } else {
      const relevantStores = safeStores.filter((st) => {
        const id = st?.id ?? st?.storeId;
        const passStore = matchesFilter(filterStore, [id, st?.name, st?.city, st?.store]);
        if (!passStore) return false;
        if (bidi && filterProduct !== null && filterProduct !== undefined && filterProduct !== '') {
          return seenProductStores.has(id);
        }
        return true;
      });
      for (let i = 0; i < relevantStores.length; i++) {
        targetTotal += Number(relevantStores[i]?.target) || 0;
      }
    }
  } else {
    const distinctMonths = Math.max(monthNums.size, 1);
    const monthlyBase = safeSales.reduce((acc, r) => acc + (Number(r?.[amountCol]) || 0), 0)
      / Math.max(new Set(safeSales.map((r) => getRowDateParts(r, activeRel)?.month).filter(Boolean)).size, 1);
    if (grainMismatch) {
      targetTotal = filtered.length * monthlyBase;
    } else {
      targetTotal = filtered.length ? monthlyBase * distinctMonths : 0;
    }
  }

  const warnings = [];
  if (bidi) {
    warnings.push('Filtro bidireccional activo: puede introducir rutas ambiguas y conteos cruzados inesperados.');
  }
  if (!dateTableSorted) {
    warnings.push('Meses ordenados alfabéticamente por falta de "Ordenar por columna" (número de mes).');
  }
  if (grainMismatch) {
    warnings.push('Desajuste de granularidad: los objetivos se están repitiendo en cada fila de venta.');
  }

  return {
    rows: filtered,
    totalSales: round(totalSales, 2),
    monthOrder,
    targetTotal: round(targetTotal, 2),
    warning: warnings.length ? warnings.join(' · ') : null,
  };
}

export function applySCD(customers = [], sales = [], { mode = 'type1', newCityMap = {} } = {}) {
  const safeCustomers = Array.isArray(customers) ? customers : [];
  const safeSales = Array.isArray(sales) ? sales : [];
  const changes = newCityMap && typeof newCityMap === 'object' ? newCityMap : {};

  const customerMap = new Map();
  for (let i = 0; i < safeCustomers.length; i++) {
    const c = safeCustomers[i];
    const id = c?.id ?? c?.customerId;
    if (id !== undefined) customerMap.set(id, c);
  }

  const parsedDates = safeSales
    .map((s) => parseDateParts(s?.date ?? s?.orderDate ?? s?.fecha))
    .filter(Boolean)
    .map((p) => formatISODate(p))
    .sort();
  const defaultEffective = parsedDates.length >= 2
    ? parsedDates[Math.floor(parsedDates.length / 2)]
    : '2025-07-01';

  const amountCol = pickAmountField(safeSales, null) || 'amount';
  const totals = new Map();

  for (let i = 0; i < safeSales.length; i++) {
    const sale = safeSales[i];
    const custId = sale?.customerId ?? sale?.id ?? sale?.customer;
    const cust = customerMap.get(custId);
    const oldCity = cust?.city ?? sale?.city ?? 'Desconocida';
    const rawChange = changes[custId];
    let assignedCity = oldCity;

    if (rawChange !== undefined && rawChange !== null) {
      const newCity = typeof rawChange === 'string' ? rawChange : rawChange.city;
      const effDate = typeof rawChange === 'object' && rawChange.effectiveDate
        ? rawChange.effectiveDate
        : (cust?.changeDate ?? defaultEffective);

      if (mode === 'type1') {
        assignedCity = newCity || oldCity;
      } else {
        const sParts = parseDateParts(sale?.date ?? sale?.orderDate ?? sale?.fecha);
        if (sParts) {
          const saleIso = formatISODate(sParts);
          assignedCity = saleIso >= effDate ? (newCity || oldCity) : oldCity;
        } else if (sale?.city) {
          assignedCity = sale.city;
        } else if (sale?.isHistorical === true || sale?.version === 1) {
          assignedCity = oldCity;
        } else if (sale?.isCurrent === true || sale?.version === 2) {
          assignedCity = newCity || oldCity;
        } else {
          assignedCity = oldCity;
        }
      }
    }

    const val = Number(sale?.[amountCol]);
    const add = Number.isFinite(val) ? val : 0;
    totals.set(assignedCity, (totals.get(assignedCity) || 0) + add);
  }

  const salesByCity = {};
  for (const city of Array.from(totals.keys()).sort((a, b) => a.localeCompare(b, 'es'))) {
    salesByCity[city] = round(totals.get(city), 2);
  }

  const historicalPreserved = mode === 'type2';
  const note = historicalPreserved
    ? 'SCD Tipo 2: se conserva una fila histórica por versión y fecha de vigencia, manteniendo las ventas pasadas en su ciudad original.'
    : 'SCD Tipo 1: se sobrescribe el atributo del cliente, reasignando retrospectivamente todo su historial a la ciudad nueva.';

  return {
    salesByCity,
    historicalPreserved,
    note,
  };
}

// -----------------------------------------------------------------------------
// 3. Motor DAX real
// -----------------------------------------------------------------------------

export function countFunctions(rows = [], col) {
  const safeRows = Array.isArray(rows) ? rows : [];
  let countA = 0;
  let countBlank = 0;
  const distinct = new Set();

  for (let i = 0; i < safeRows.length; i++) {
    const v = safeRows[i]?.[col];
    if (isNullish(v)) {
      countBlank++;
      // En DAX real, DISTINCTCOUNT contabiliza BLANK como un valor distinto.
      distinct.add('__DAX_BLANK__');
    } else {
      countA++;
      distinct.add(v instanceof Date ? v.toISOString() : v);
    }
  }

  return {
    countRows: safeRows.length,
    countA,
    countBlank,
    distinctCount: distinct.size,
  };
}

export function calcPlacementEval(kind = 'measure') {
  if (kind === 'column') {
    return {
      evaluatedAt: 'refresh',
      reactsToFilter: false,
      addsModelRAM: true,
      canUseVisualAxis: true,
      summary: 'Columna calculada: se calcula al actualizar los datos (no por visual) y se guarda en RAM del modelo; sirve en ejes y segmentadores. Excepción desde dic-2026: columnas dependientes del usuario en Direct Lake.',
    };
  }
  if (kind === 'visual') {
    return {
      evaluatedAt: 'visual-matrix',
      reactsToFilter: true,
      addsModelRAM: false,
      canUseVisualAxis: false,
      summary: 'Cálculo visual: se evalúa sobre la tabla ya resumida del propio visual sin añadir columnas ni RAM al modelo semántico.',
    };
  }
  return {
    evaluatedAt: 'visual',
    reactsToFilter: true,
    addsModelRAM: false,
    canUseVisualAxis: false,
    summary: 'Medida DAX: se evalúa por visual según el contexto de filtro activo, no consume RAM de tabla y se coloca en valores (no en ejes).',
  };
}

export function evalSwitch(values = [], thresholds = [], { descending = true } = {}) {
  const safeValues = (Array.isArray(values) ? values : []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const rawRules = (Array.isArray(thresholds) ? thresholds : []).map((t, idx) => ({
    threshold: Number(t?.min ?? t?.threshold ?? t?.value ?? t?.cutoff ?? 0),
    label: String(t?.label ?? `Tramo ${idx + 1}`),
  }));

  const ordered = rawRules.slice().sort((a, b) => (descending ? b.threshold - a.threshold : a.threshold - b.threshold));
  const correctOrdered = rawRules.slice().sort((a, b) => b.threshold - a.threshold);

  const countMap = new Map();
  for (let i = 0; i < ordered.length; i++) countMap.set(ordered[i].label, 0);
  let otherCount = 0;

  let wrongHits = 0;
  for (let i = 0; i < safeValues.length; i++) {
    const v = safeValues[i];
    const hit = ordered.find((r) => v >= r.threshold);
    const correctHit = correctOrdered.find((r) => v >= r.threshold);
    if (hit) {
      countMap.set(hit.label, (countMap.get(hit.label) || 0) + 1);
      if (!descending && ordered.length >= 2 && hit.label === ordered[0].label && correctHit && correctHit.label !== hit.label) {
        wrongHits++;
      }
    } else {
      otherCount++;
    }
  }

  const buckets = ordered.map((r) => ({ label: r.label, count: countMap.get(r.label) || 0 }));
  if (otherCount > 0) buckets.push({ label: 'Otros', count: otherCount });

  return {
    buckets,
    wrongAllFirst: wrongHits > 0,
  };
}

function normalizeActiveFilters(activeFilter, rows, groupBy) {
  const cols = new Set(getColumns(rows));
  const predicates = [];
  if (!activeFilter || typeof activeFilter !== 'object') return predicates;

  for (const [rawKey, rawVal] of Object.entries(activeFilter)) {
    if (rawVal === null || rawVal === undefined || rawVal === '') continue;
    let col = rawKey;
    if (!cols.has(col) && /^selected/i.test(rawKey)) {
      const stripped = rawKey.replace(/^selected/i, '');
      const candidates = [
        groupBy,
        stripped.charAt(0).toLowerCase() + stripped.slice(1),
        stripped.toLowerCase(),
        stripped.replace(/ies$/i, 'y').toLowerCase(),
        stripped.replace(/s$/i, '').toLowerCase(),
      ];
      const found = candidates.find((c) => c && cols.has(c));
      if (found) col = found;
    }
    if (!cols.has(col)) continue;
    const allowed = Array.isArray(rawVal) ? rawVal : [rawVal];
    if (!allowed.length) continue;
    predicates.push({ col, allowed: new Set(allowed) });
  }
  return predicates;
}

export function evalDAXCalculate(
  rows = [],
  { groupBy = 'city', activeFilter = {}, modifier = 'none', valueCol = 'amount' } = {},
) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const metricCol = pickAmountField(safeRows, valueCol) || valueCol;
  const predicates = normalizeActiveFilters(activeFilter, safeRows, groupBy);

  const passesAllPredicates = (row) => predicates.every((p) => p.allowed.has(row?.[p.col]));
  const sumRows = (list) => list.reduce((acc, r) => {
    const n = Number(r?.[metricCol]);
    return Number.isFinite(n) ? acc + n : acc;
  }, 0);

  const slicerRows = safeRows.filter(passesAllPredicates);
  const grandTotalAll = sumRows(safeRows);
  const slicerTotal = sumRows(slicerRows);

  const groups = Array.from(new Set(safeRows.map((r) => r?.[groupBy]).filter((g) => !isNullish(g))));
  const outRows = [];
  let pctSum = 0;

  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const groupAll = safeRows.filter((r) => r?.[groupBy] === g);
    const groupFiltered = groupAll.filter(passesAllPredicates);
    const value = sumRows(groupFiltered);

    let totalRef = value;
    if (modifier === 'all' || modifier === 'removefilters') {
      totalRef = grandTotalAll;
    } else if (modifier === 'allselected') {
      totalRef = slicerTotal;
    } else if (modifier === 'keepfilters') {
      totalRef = slicerTotal;
    } else {
      totalRef = value;
    }

    const pct = totalRef === 0 ? 0 : round((value / totalRef) * 100, 2);
    pctSum += pct;
    outRows.push({
      group: g,
      value: round(value, 2),
      pct,
      totalRef: round(totalRef, 2),
    });
  }

  let contextRule = 'Sin modificador: el denominador conserva el filtro de fila del visual (cada fila da 100 %).';
  if (modifier === 'all') {
    contextRule = 'ALL(): elimina todos los filtros (de fila y segmentadores) y compara contra el total absoluto de la tabla.';
  } else if (modifier === 'removefilters') {
    contextRule = 'REMOVEFILTERS(): limpia el contexto de filtro igual que ALL() para calcular sobre el total global.';
  } else if (modifier === 'allselected') {
    contextRule = 'ALLSELECTED(): elimina el filtro de fila del visual pero respeta los segmentadores externos; los porcentajes suman 100 %.';
  } else if (modifier === 'keepfilters') {
    contextRule = 'KEEPFILTERS(): intersecta el filtro existente en vez de sobrescribirlo, respetando el universo filtrado del visual.';
  }

  return {
    rows: outRows,
    pctSum: round(pctSum, 2),
    contextRule,
  };
}

export function evalRankX(
  rows = [],
  { groupBy = 'city', useAll = false, checkHasOneValue = false } = {},
) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const metricCol = pickAmountField(safeRows, null) || 'amount';

  const totals = new Map();
  for (let i = 0; i < safeRows.length; i++) {
    const r = safeRows[i];
    const g = r?.[groupBy];
    if (isNullish(g)) continue;
    const v = Number(r?.[metricCol]);
    totals.set(g, (totals.get(g) || 0) + (Number.isFinite(v) ? v : 0));
  }

  const aggregated = Array.from(totals.entries()).map(([group, value]) => ({
    group,
    value: round(value, 2),
  }));

  const sortedVals = aggregated.map((x) => x.value).sort((a, b) => b - a);

  const outRows = aggregated.map((item) => {
    const rank = useAll ? sortedVals.indexOf(item.value) + 1 : 1;
    return {
      group: item.group,
      value: item.value,
      rank,
    };
  });

  const allOnes = outRows.length > 0 && outRows.every((r) => r.rank === 1);
  const totalRowRank = checkHasOneValue ? null : 1;

  return {
    rows: outRows,
    allOnes,
    totalRowRank,
  };
}

export function evalContextTransition(
  rows = [],
  { groupBy = 'day', expr = 'measure-sumx' } = {},
) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const metricCol = pickAmountField(safeRows, null) || 'amount';

  let grandTotal = 0;
  const totals = new Map();
  for (let i = 0; i < safeRows.length; i++) {
    const r = safeRows[i];
    const v = Number(r?.[metricCol]);
    const add = Number.isFinite(v) ? v : 0;
    grandTotal += add;
    const g = r?.[groupBy];
    if (!isNullish(g)) totals.set(g, (totals.get(g) || 0) + add);
  }

  const outRows = [];
  for (const [group, groupSum] of totals.entries()) {
    const value = expr === 'bare-sum' ? grandTotal : groupSum;
    outRows.push({
      group,
      value: round(value, 2),
    });
  }

  const first = outRows[0]?.value;
  const allIdentical = outRows.length > 1 && outRows.every((r) => r.value === first);

  return {
    rows: outRows,
    allIdentical,
  };
}

export function evalUserRelationship(
  orders = [],
  { dateField = 'orderDate', useInactive = false } = {},
) {
  const safeOrders = Array.isArray(orders) ? orders : [];
  const metricCol = pickAmountField(safeOrders, null) || 'amount';
  const hasOrderDate = safeOrders.some((o) => o && o.orderDate !== undefined);
  const activeField = hasOrderDate ? 'orderDate' : (dateField || 'date');
  const inactiveField = dateField && dateField !== 'orderDate'
    ? dateField
    : (safeOrders.some((o) => o && o.shipDate !== undefined) ? 'shipDate' : 'deliveryDate');
  const effectiveField = useInactive ? inactiveField : activeField;

  const buckets = new Map();
  let total = 0;

  for (let i = 0; i < safeOrders.length; i++) {
    const o = safeOrders[i];
    const v = Number(o?.[metricCol]);
    const add = Number.isFinite(v) ? v : 0;
    const dp = getRowDateParts(o, effectiveField);
    if (!dp) continue;
    const key = dp.year
      ? `${dp.year}-${String(dp.month).padStart(2, '0')}`
      : MONTH_NAMES_ES[dp.month - 1];
    buckets.set(key, (buckets.get(key) || 0) + add);
    total += add;
  }

  const keys = Array.from(buckets.keys()).sort((a, b) => {
    const idxA = MONTH_NAMES_ES.indexOf(a);
    const idxB = MONTH_NAMES_ES.indexOf(b);
    if (idxA !== -1 && idxB !== -1) return idxA - idxB;
    return a.localeCompare(b);
  });

  const byMonth = keys.map((month) => ({
    month,
    total: round(buckets.get(month), 2),
  }));

  return {
    byMonth,
    total: round(total, 2),
  };
}

export function evalTimeIntelligence(
  dailySeries = [],
  { fn = 'TOTALYTD', cutoffMonth = 5, hasDateTable = true } = {},
) {
  const safeSeries = Array.isArray(dailySeries) ? dailySeries : [];
  const cMonth = clamp(Math.floor(Number(cutoffMonth) || 1), 1, 12);
  const metricCol = pickAmountField(safeSeries, null) || 'value';

  let monthsIncluded = [];
  let periodLabel = '';

  if (fn === 'TOTALQTD') {
    // Trimestre de 3 meses: ene-mar (1-3), abr-jun (4-6), jul-sep (7-9), oct-dic (10-12).
    const quarter = Math.floor((cMonth - 1) / 3) + 1;
    const qStart = (quarter - 1) * 3 + 1;
    for (let m = qStart; m <= cMonth; m++) monthsIncluded.push(m);
    periodLabel = `Q${quarter} QTD (${MONTH_NAMES_ES[qStart - 1]}–${MONTH_NAMES_ES[cMonth - 1]}, trimestre de 3 meses)`;
  } else if (fn === 'TOTALMTD') {
    monthsIncluded = [cMonth];
    periodLabel = `MTD (${MONTH_NAMES_ES[cMonth - 1]})`;
  } else if (fn === 'SPLY') {
    monthsIncluded = [cMonth];
    periodLabel = `SPLY (${MONTH_NAMES_ES[cMonth - 1]} vs año anterior)`;
  } else {
    for (let m = 1; m <= cMonth; m++) monthsIncluded.push(m);
    periodLabel = `YTD (ene–${MONTH_NAMES_ES[cMonth - 1]})`;
  }

  const monthSet = new Set(monthsIncluded);
  const parsedRows = [];
  const years = new Set();

  for (let i = 0; i < safeSeries.length; i++) {
    const row = safeSeries[i];
    const dp = getRowDateParts(row, 'date');
    if (!dp) continue;
    if (dp.year !== null) years.add(dp.year);
    const val = Number(row?.[metricCol] ?? row?.current ?? 0);
    const priorVal = row?.prior !== undefined ? Number(row.prior) : (row?.prevValue !== undefined ? Number(row.prevValue) : null);
    parsedRows.push({
      year: dp.year,
      month: dp.month,
      value: Number.isFinite(val) ? val : 0,
      prior: priorVal !== null && Number.isFinite(priorVal) ? priorVal : null,
    });
  }

  const sortedYears = Array.from(years).sort((a, b) => a - b);
  const currentYear = sortedYears.length ? sortedYears[sortedYears.length - 1] : null;
  const prevYear = currentYear !== null && years.has(currentYear - 1) ? currentYear - 1 : null;

  let currentTotal = 0;
  let refAcc = 0;
  let hasRef = false;

  for (let i = 0; i < parsedRows.length; i++) {
    const pr = parsedRows[i];
    if (!monthSet.has(pr.month)) continue;
    if (currentYear === null || pr.year === currentYear) {
      currentTotal += pr.value;
      if (prevYear === null && pr.prior !== null) {
        refAcc += pr.prior;
        hasRef = true;
      }
    } else if (pr.year === prevYear) {
      refAcc += pr.value;
      hasRef = true;
    }
  }

  const refTotal = hasRef ? round(refAcc, 2) : null;
  const yoyPct = refTotal !== null && refTotal !== 0
    ? round(((currentTotal - refTotal) / Math.abs(refTotal)) * 100, 2)
    : null;

  const warning = hasDateTable
    ? null
    : 'Falta una tabla de fechas continua marcada como tal: YTD/QTD/MTD/SPLY pueden devolver vacíos o totales incompletos.';

  return {
    periodLabel,
    currentTotal: round(currentTotal, 2),
    refTotal,
    yoyPct,
    monthsIncluded,
    warning,
  };
}

// -----------------------------------------------------------------------------
// 4. Tiempo y exploración
// -----------------------------------------------------------------------------

export function rollingAverage(values = [], window = 3) {
  const safeValues = Array.isArray(values) ? values : [];
  const w = Math.max(1, Math.floor(Number(window) || 1));
  const out = [];

  for (let i = 0; i < safeValues.length; i++) {
    const start = Math.max(0, i - w + 1);
    let sum = 0;
    let count = 0;
    for (let j = start; j <= i; j++) {
      const v = safeValues[j];
      if (typeof v === 'number' && Number.isFinite(v)) {
        sum += v;
        count++;
      }
    }
    out.push(count ? round(sum / count, 4) : null);
  }

  return out;
}

export function detectAnomalies(values = [], { sensitivity = 70, window = 5 } = {}) {
  const safeValues = (Array.isArray(values) ? values : []).map((v) => Number(v));
  const n = safeValues.length;
  if (!n) {
    return { upper: [], lower: [], expected: [], anomalyIndices: [], count: 0 };
  }

  // Mayor sensibilidad => k estrictamente menor => banda más estrecha => >= anomalías.
  const s = clamp(Number(sensitivity), 0, 100);
  const k = 3.2 - (s / 100) * 2.5;
  const w = Math.max(2, Math.floor(Number(window) || 5));
  const half = Math.floor(w / 2);

  const finiteAll = safeValues.filter((v) => Number.isFinite(v));
  const sortedAll = finiteAll.slice().sort((a, b) => a - b);
  const globalMed = medianSorted(sortedAll);
  const absDevs = sortedAll.map((v) => Math.abs(v - globalMed)).sort((a, b) => a - b);
  const robustGlobalSigma = medianSorted(absDevs) * 1.4826;
  const globalStd = popStd(finiteAll, mean(finiteAll));

  const expected = [];
  const upper = [];
  const lower = [];
  const anomalyIndices = [];

  for (let i = 0; i < n; i++) {
    const v = safeValues[i];
    const neighbors = [];
    const lo = Math.max(0, i - half);
    const hi = Math.min(n - 1, i + half);
    for (let j = lo; j <= hi; j++) {
      if (j !== i && Number.isFinite(safeValues[j])) neighbors.push(safeValues[j]);
    }

    const exp = neighbors.length ? mean(neighbors) : globalMed;
    const localSigma = neighbors.length >= 2 ? popStd(neighbors, exp) : 0;
    const baseSigma = Math.max(localSigma, robustGlobalSigma * 0.8);
    const sigma = baseSigma > 1e-9 ? baseSigma : globalStd;

    const up = exp + k * sigma;
    const low = exp - k * sigma;

    expected.push(round(exp, 4));
    upper.push(round(up, 4));
    lower.push(round(low, 4));

    if (Number.isFinite(v) && (v > up + 1e-12 || v < low - 1e-12)) {
      anomalyIndices.push(i);
    }
  }

  return {
    upper,
    lower,
    expected,
    anomalyIndices,
    count: anomalyIndices.length,
  };
}

export function histogramBins(values = [], numBins = 8) {
  const nums = (Array.isArray(values) ? values : []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (!nums.length) {
    return { bins: [], modalityHint: 'sin datos' };
  }

  const nBins = Math.max(1, Math.floor(Number(numBins) || 8));
  let min = nums[0];
  let max = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] < min) min = nums[i];
    if (nums[i] > max) max = nums[i];
  }

  if (min === max) {
    return {
      bins: [{ lo: round(min, 4), hi: round(max, 4), count: nums.length }],
      modalityHint: 'constante',
    };
  }

  const width = (max - min) / nBins;
  const counts = new Array(nBins).fill(0);
  for (let i = 0; i < nums.length; i++) {
    let idx = Math.floor((nums[i] - min) / width);
    if (idx >= nBins) idx = nBins - 1;
    if (idx < 0) idx = 0;
    counts[idx]++;
  }

  const bins = counts.map((count, i) => ({
    lo: round(min + i * width, 4),
    hi: round(i === nBins - 1 ? max : min + (i + 1) * width, 4),
    count,
  }));

  const peaks = [];
  for (let i = 0; i < counts.length; i++) {
    const c = counts[i];
    if (c === 0) continue;
    const left = i > 0 ? counts[i - 1] : -1;
    const right = i < counts.length - 1 ? counts[i + 1] : -1;
    if (c >= left && c >= right && (c > left || c > right)) {
      peaks.push(i);
    }
  }

  const distinctPeaks = [];
  for (let p = 0; p < peaks.length; p++) {
    const idx = peaks[p];
    if (!distinctPeaks.length) {
      distinctPeaks.push(idx);
      continue;
    }
    const prevIdx = distinctPeaks[distinctPeaks.length - 1];
    let valley = Infinity;
    for (let j = prevIdx + 1; j < idx; j++) {
      if (counts[j] < valley) valley = counts[j];
    }
    const lowerPeak = Math.min(counts[prevIdx], counts[idx]);
    if (idx - prevIdx >= 2 && valley <= lowerPeak * 0.7) {
      distinctPeaks.push(idx);
    } else if (counts[idx] > counts[prevIdx]) {
      distinctPeaks[distinctPeaks.length - 1] = idx;
    }
  }

  let modalityHint = 'unimodal';
  if (distinctPeaks.length === 2) {
    modalityHint = 'bimodal';
  } else if (distinctPeaks.length >= 3) {
    modalityHint = 'multimodal';
  } else if (distinctPeaks.length === 0) {
    modalityHint = 'uniforme';
  } else {
    const avg = mean(nums);
    const std = popStd(nums, avg);
    const sorted = nums.slice().sort((a, b) => a - b);
    const med = medianSorted(sorted);
    if (std > 1e-9 && avg - med > 0.25 * std) modalityHint = 'unimodal (sesgada a la derecha)';
    else if (std > 1e-9 && med - avg > 0.25 * std) modalityHint = 'unimodal (sesgada a la izquierda)';
  }

  return { bins, modalityHint };
}

export function iqrOutliers(values = []) {
  const nums = (Array.isArray(values) ? values : []).filter((v) => typeof v === 'number' && Number.isFinite(v));
  if (!nums.length) {
    return {
      q1: 0,
      q2: 0,
      q3: 0,
      iqr: 0,
      lowerFence: 0,
      upperFence: 0,
      outliers: [],
      meanWith: 0,
      meanWithout: 0,
      median: 0,
    };
  }

  const sorted = nums.slice().sort((a, b) => a - b);
  const q1 = quantileSorted(sorted, 0.25);
  const q2 = quantileSorted(sorted, 0.5);
  const q3 = quantileSorted(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  const outliers = [];
  const inliers = [];
  for (let i = 0; i < nums.length; i++) {
    const v = nums[i];
    if (v < lowerFence || v > upperFence) outliers.push(v);
    else inliers.push(v);
  }

  const meanWith = mean(nums);
  const meanWithout = inliers.length ? mean(inliers) : meanWith;

  return {
    q1: round(q1, 4),
    q2: round(q2, 4),
    q3: round(q3, 4),
    iqr: round(iqr, 4),
    lowerFence: round(lowerFence, 4),
    upperFence: round(upperFence, 4),
    outliers,
    meanWith: round(meanWith, 4),
    meanWithout: round(meanWithout, 4),
    median: round(q2, 4),
  };
}

export function pearsonCorr(xs = [], ys = []) {
  const safeX = Array.isArray(xs) ? xs : [];
  const safeY = Array.isArray(ys) ? ys : [];
  const nMax = Math.min(safeX.length, safeY.length);
  const px = [];
  const py = [];
  for (let i = 0; i < nMax; i++) {
    const x = safeX[i];
    const y = safeY[i];
    if (typeof x === 'number' && Number.isFinite(x) && typeof y === 'number' && Number.isFinite(y)) {
      px.push(x);
      py.push(y);
    }
  }
  const n = px.length;
  if (n < 2) return { r: 0, r2: 0 };

  const mx = mean(px);
  const my = mean(py);
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = px[i] - mx;
    const dy = py[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  if (denom === 0) return { r: 0, r2: 0 };

  const r = clamp(num / denom, -1, 1);
  return {
    r: round(r, 4),
    r2: round(r * r, 4),
  };
}

export function decompositionTree(rows = [], dimensions = [], valueCol = 'churn') {
  const safeRows = Array.isArray(rows) ? rows : [];
  const dims = Array.isArray(dimensions) ? dimensions : [];
  const metricCol = pickAmountField(safeRows, valueCol) || valueCol;

  const rootTotal = safeRows.reduce((acc, r) => {
    const v = Number(r?.[metricCol]);
    return Number.isFinite(v) ? acc + v : acc;
  }, 0);

  const levels = [];
  let topDriver = null;
  let topDriverMulti = false;

  for (let d = 0; d < dims.length; d++) {
    const dim = dims[d];
    const groups = new Map();
    for (let i = 0; i < safeRows.length; i++) {
      const r = safeRows[i];
      const key = isNullish(r?.[dim]) ? '(en blanco)' : String(r[dim]);
      const v = Number(r?.[metricCol]);
      groups.set(key, (groups.get(key) || 0) + (Number.isFinite(v) ? v : 0));
    }

    const branches = Array.from(groups.entries())
      .map(([key, value]) => ({
        key,
        value: round(value, 2),
        share: rootTotal === 0 ? 0 : round((value / rootTotal) * 100, 2),
      }))
      .sort((a, b) => b.value - a.value);

    levels.push({ dim, branches });

    if (branches.length > 0) {
      const isMulti = branches.length > 1;
      const candidate = { dim, ...branches[0] };
      if (!topDriver || (isMulti && !topDriverMulti) || (isMulti === topDriverMulti && candidate.share > topDriver.share)) {
        topDriver = candidate;
        topDriverMulti = isMulti;
      }
    }
  }

  return {
    rootTotal: round(rootTotal, 2),
    levels,
    topDriver,
  };
}

// -----------------------------------------------------------------------------
// 5. Visualización, paradoja de Simpson y servicio Power BI
// -----------------------------------------------------------------------------

export function simpsonParadoxBreakdown(data = []) {
  const safeData = Array.isArray(data) ? data : [];

  const cityAgg = new Map();
  const segAgg = new Map();
  const segCity = new Map();

  for (let i = 0; i < safeData.length; i++) {
    const row = safeData[i] || {};
    const city = String(row.city ?? 'Desconocida');
    const segment = String(row.segment ?? 'General');
    const lost = Number(row.lost) || 0;
    const total = Number(row.total) || 0;

    if (!cityAgg.has(city)) cityAgg.set(city, { city, lost: 0, total: 0 });
    cityAgg.get(city).lost += lost;
    cityAgg.get(city).total += total;

    if (!segAgg.has(segment)) segAgg.set(segment, { segment, lost: 0, total: 0 });
    segAgg.get(segment).lost += lost;
    segAgg.get(segment).total += total;

    if (!segCity.has(segment)) segCity.set(segment, new Map());
    const sc = segCity.get(segment);
    if (!sc.has(city)) sc.set(city, { city, lost: 0, total: 0 });
    sc.get(city).lost += lost;
    sc.get(city).total += total;
  }

  const byCity = Array.from(cityAgg.values()).map((c) => ({
    city: c.city,
    lost: c.lost,
    total: c.total,
    rate: c.total > 0 ? round((c.lost / c.total) * 100, 2) : 0,
  }));

  const bySegment = Array.from(segAgg.values()).map((s) => {
    const cityEntries = Array.from(segCity.get(s.segment).values()).map((c) => ({
      city: c.city,
      lost: c.lost,
      total: c.total,
      rate: c.total > 0 ? round((c.lost / c.total) * 100, 2) : 0,
    }));
    const sortedCities = cityEntries.slice().sort((a, b) => b.rate - a.rate);
    return {
      segment: s.segment,
      lost: s.lost,
      total: s.total,
      rate: s.total > 0 ? round((s.lost / s.total) * 100, 2) : 0,
      leader: sortedCities[0]?.city ?? null,
      byCity: cityEntries,
    };
  });

  const sortedAggCities = byCity.slice().sort((a, b) => b.rate - a.rate);
  const aggregatedLeader = sortedAggCities[0]?.city ?? null;

  const comparableSegments = bySegment.filter((s) => s.byCity.length >= 2);
  let segmentLeader = aggregatedLeader;
  let allAgree = false;
  if (comparableSegments.length > 0) {
    const tally = new Map();
    for (let i = 0; i < comparableSegments.length; i++) {
      const lead = comparableSegments[i].leader;
      if (lead) tally.set(lead, (tally.get(lead) || 0) + 1);
    }
    const rankedLeaders = Array.from(tally.entries()).sort((a, b) => b[1] - a[1]);
    if (rankedLeaders.length) {
      segmentLeader = rankedLeaders[0][0];
      allAgree = rankedLeaders[0][1] === comparableSegments.length;
    }
  }

  const paradoxDetected = Boolean(
    aggregatedLeader && segmentLeader && allAgree && aggregatedLeader !== segmentLeader,
  );

  return {
    byCity,
    bySegment,
    aggregatedLeader,
    segmentLeader,
    paradoxDetected,
  };
}

export function evalDashboardLoad({
  visualCount = 5,
  hasRadar = false,
  truncatedAxis = false,
  kpiHasTarget = true,
  hasActionContext = true,
} = {}) {
  const nVisuals = Math.max(0, Math.floor(Number(visualCount) || 0));
  const issues = [];
  let cognitiveLoadSec = 0.8 + nVisuals * 0.8;
  let clarityScore = 100;

  if (nVisuals === 0) {
    clarityScore -= 80;
    issues.push('El panel no tiene ningún visual que aporte información.');
  } else if (nVisuals > 6) {
    const extra = nVisuals - 6;
    cognitiveLoadSec += extra * 1.1;
    clarityScore -= Math.min(40, extra * 7);
    issues.push(`Demasiados visuales (${nVisuals}): superar 6 por página rompe la regla de lectura de 5 segundos.`);
  }

  if (hasRadar) {
    cognitiveLoadSec += 2.4;
    clarityScore -= 18;
    issues.push('Gráfico de radar: dificulta comparar magnitudes con precisión; mejor barras ordenadas.');
  }

  if (truncatedAxis) {
    cognitiveLoadSec += 1.8;
    clarityScore -= 30;
    issues.push('Eje truncado: no empezar las barras en cero exagera diferencias y engaña visualmente.');
  }

  if (!kpiHasTarget) {
    cognitiveLoadSec += 1.2;
    clarityScore -= 15;
    issues.push('KPI sin objetivo ni referencia: un número aislado no indica si va bien o mal.');
  }

  if (!hasActionContext) {
    cognitiveLoadSec += 1.4;
    clarityScore -= 15;
    issues.push('Sin contexto para actuar: falta comparación temporal o desglose para tomar decisiones.');
  }

  return {
    cognitiveLoadSec: round(cognitiveLoadSec, 1),
    clarityScore: clamp(Math.round(clarityScore), 0, 100),
    misleading: Boolean(truncatedAxis),
    issues,
  };
}

export function evalConnectionMode(
  mode = 'import',
  { datasetGB = 1.2, needsRealTime = false, inFabric = false } = {},
) {
  const gb = Math.max(0.01, Number(datasetGB) || 1.2);

  if (mode === 'directquery') {
    return {
      fileSizeMB: 2,
      clickLatencyMs: Math.round(620 + gb * 380),
      freshnessMin: 0,
      note: 'DirectQuery deja el archivo muy ligero y consulta en tiempo real, pero cada clic lanza consultas al origen y es más lento al interactuar que Import.',
      fastInteraction: false,
    };
  }

  if (mode === 'live') {
    return {
      fileSizeMB: 1.2,
      clickLatencyMs: Math.round(140 + gb * 40),
      freshnessMin: 60,
      note: 'Conexión en directo (Live): reutiliza un modelo semántico ya publicado con archivo mínimo y latencia moderada.',
      fastInteraction: true,
    };
  }

  if (mode === 'directlake') {
    return {
      fileSizeMB: 5,
      clickLatencyMs: inFabric ? Math.round(95 + gb * 30) : Math.round(650 + gb * 350),
      freshnessMin: 2,
      note: inFabric
        ? 'Direct Lake en Fabric: combina almacenamiento en lago (sin duplicar datos en el archivo) con velocidad cercana a Import.'
        : 'Direct Lake requiere Microsoft Fabric / OneLake: fuera de ese entorno cae a rendimiento similar a DirectQuery.',
      fastInteraction: Boolean(inFabric),
    };
  }

  return {
    fileSizeMB: round((gb * 1024) / 6, 1),
    clickLatencyMs: Math.round(45 + gb * 25),
    freshnessMin: 60,
    note: needsRealTime
      ? 'Import es el modo más rápido al interactuar gracias a VertiPaq en memoria, aunque requiere actualización programada y no ofrece tiempo real estricto.'
      : 'Import es el modo más rápido al interactuar con visuales gracias a la compresión VertiPaq en memoria.',
    fastInteraction: true,
  };
}

export function evalIncrementalFolding({
  totalYears = 5,
  refreshDays = 7,
  foldingBroken = false,
  incremental = false,
} = {}) {
  const years = Math.max(0.1, Number(totalYears) || 5);
  const totalDays = Math.max(1, years * 365);
  const rDays = Math.max(1, Number(refreshDays) || 7);
  const foldsToDB = !foldingBroken;

  // Sin query folding la partición RangeStart/RangeEnd no baja al origen y se escanea el 100 %.
  const effectivePct = incremental && foldsToDB
    ? Math.min(100, (rDays / totalDays) * 100)
    : 100;

  const baseFullMinutes = years * 4.5;
  const foldingPenalty = foldingBroken ? 3.2 : 1;
  const refreshMinutes = 0.4 + baseFullMinutes * (effectivePct / 100) * foldingPenalty;

  return {
    rowsScannedPct: round(effectivePct, 2),
    refreshMinutes: round(refreshMinutes, 2),
    foldsToDB,
  };
}

export function applyRLS(rows = [], userRole, roleRules = {}) {
  const safeRows = Array.isArray(rows) ? rows : [];
  const rules = roleRules && typeof roleRules === 'object' ? roleRules : {};
  const cols = getColumns(safeRows);
  const regionCol = ['region', 'city', 'territory', 'country', 'zona'].find((c) => cols.includes(c)) || null;

  if (!Object.prototype.hasOwnProperty.call(rules, userRole)) {
    return {
      visibleRows: [],
      totalRows: safeRows.length,
      leakedOtherRegions: 0,
    };
  }

  const rule = rules[userRole];
  let visibleRows = [];
  let leakedOtherRegions = 0;

  if (rule === 'NO_FILTER' || rule === 'none' || rule === false) {
    visibleRows = safeRows.slice();
    if (regionCol) {
      leakedOtherRegions = visibleRows.filter((r) => String(r?.[regionCol] ?? '') !== String(userRole)).length;
    }
  } else if (rule === '*') {
    visibleRows = safeRows.slice();
  } else if (typeof rule === 'function') {
    visibleRows = safeRows.filter((r) => Boolean(rule(r)));
  } else if (Array.isArray(rule)) {
    const allowed = new Set(rule);
    visibleRows = regionCol ? safeRows.filter((r) => allowed.has(r?.[regionCol])) : [];
  } else if (typeof rule === 'string') {
    visibleRows = regionCol ? safeRows.filter((r) => r?.[regionCol] === rule) : [];
  } else if (rule && typeof rule === 'object') {
    if (rule.field && Array.isArray(rule.values)) {
      const allowed = new Set(rule.values);
      visibleRows = safeRows.filter((r) => allowed.has(r?.[rule.field]));
    } else {
      const entries = Object.entries(rule);
      visibleRows = safeRows.filter((r) => entries.every(([k, v]) => (Array.isArray(v) ? v.includes(r?.[k]) : r?.[k] === v)));
    }
  }

  return {
    visibleRows,
    totalRows: safeRows.length,
    leakedOtherRegions,
  };
}

export function perfAnalyzerBreakdown({
  visualCount = 6,
  measuresComplex = false,
  starSchema = true,
  unusedCols = false,
} = {}) {
  const nVisuals = Math.max(1, Math.floor(Number(visualCount) || 6));

  let daxMs = nVisuals * 65;
  if (measuresComplex) daxMs *= 2.6;
  if (!starSchema) daxMs *= 1.85;
  if (unusedCols) daxMs *= 1.25;

  let visualMs = nVisuals * 85;
  if (nVisuals > 8) visualMs += (nVisuals - 8) * 65;

  let otherMs = nVisuals * 55;
  if (unusedCols) otherMs += 180;
  if (!starSchema) otherMs += 140;

  daxMs = Math.round(daxMs);
  visualMs = Math.round(visualMs);
  otherMs = Math.round(otherMs);
  const totalMs = daxMs + visualMs + otherMs;

  let bottleneck = 'visual';
  if (daxMs >= visualMs && daxMs >= otherMs) bottleneck = 'dax';
  else if (otherMs >= visualMs && otherMs >= daxMs) bottleneck = 'other';

  return {
    totalMs,
    daxMs,
    visualMs,
    otherMs,
    bottleneck,
  };
}
