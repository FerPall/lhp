const EMPTY_VALUE_TOKENS = new Set([
  '',
  '-',
  '--',
  '—',
  'n/a',
  'na',
  'ninguno',
  'ninguna',
  'no',
  'sin inquilino',
  'sin matricula',
  'sin matrícula',
  'ninguna matricula',
  'ninguna matrícula',
  'null',
  'undefined',
]);

/**
 * Normaliza un encabezado o texto quitando tildes y espacios redundantes.
 */
export function normalizeHeaderToken(value) {
  return String(value ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[º°.#]/g, '')
    .replace(/[\s_-]+/g, ' ')
    .trim();
}

/**
 * Normaliza una matrícula para comparaciones exactas sin distinguir espacios, guiones o mayúsculas.
 */
export function canonicalPlate(plate) {
  return String(plate ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Formatea una matrícula limpia para mostrar en pantalla.
 */
export function formatPlateDisplay(plate) {
  return String(plate ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

/**
 * Normaliza texto opcional (ej. inquilino). Devuelve '' si equivale a vacío.
 */
export function cleanOptionalText(value) {
  const trimmed = String(value ?? '').trim();
  const normalized = normalizeHeaderToken(trimmed);
  if (EMPTY_VALUE_TOKENS.has(normalized)) {
    return '';
  }
  return trimmed;
}

/**
 * Normaliza el identificador de planta conservando letras (A, B...) o números (-1, 1, 2...).
 */
export function normalizePlantaLabel(rawPlanta) {
  const cleaned = cleanOptionalText(rawPlanta);
  if (!cleaned) return '';

  const withoutPrefix = cleaned
    .replace(/^(?:planta|piso|nivel|plant)\s+/i, '')
    .trim();

  if (/^[+-]?\d+$/.test(withoutPrefix)) {
    return String(Number.parseInt(withoutPrefix, 10));
  }

  return withoutPrefix.toUpperCase();
}

/**
 * Extrae el número de plaza y, cuando no hay planta explícita (o va incrustada),
 * la planta correspondiente (ej: "0001A", "A-0001", "0001-A", "-1-0001", "1-0001", "S1-0001").
 */
export function extractPlazaAndPlanta(rawPlaza, rawPlanta = '') {
  const cleanRawPlaza = String(rawPlaza ?? '').trim();
  const explicitPlanta = normalizePlantaLabel(rawPlanta);

  if (!cleanRawPlaza) {
    return {
      plaza: '',
      planta: explicitPlanta,
      rawPlaza: '',
    };
  }

  let extractedPlanta = '';
  let extractedPlaza = cleanRawPlaza;

  // Caso 1: Letra al principio ("A-0001", "A 0001", "A/0001", "A0001")
  const prefixAlphaMatch = cleanRawPlaza.match(/^([A-Za-z]{1,2})[\s\-_/]*(\d{1,6})$/);
  // Caso 2: Letra al final ("0001-A", "0001 A", "0001A")
  const suffixAlphaMatch = cleanRawPlaza.match(/^(\d{1,6})[\s\-_/]*([A-Za-z]{1,2})$/);
  // Caso 3: Planta numérica o código S1/PB/P1 con separador explícito ("-1-0001", "1-0001", "S1-0001", "PB-0001")
  const prefixFloorMatch = cleanRawPlaza.match(
    /^(-?\d{1,2}|(?:S|SS|P|PB)-?\d{0,2})[\s\-_/]+(\d{1,6})$/i
  );

  if (prefixAlphaMatch) {
    extractedPlanta = normalizePlantaLabel(prefixAlphaMatch[1]);
    extractedPlaza = prefixAlphaMatch[2];
  } else if (suffixAlphaMatch) {
    extractedPlanta = normalizePlantaLabel(suffixAlphaMatch[2]);
    extractedPlaza = suffixAlphaMatch[1];
  } else if (prefixFloorMatch) {
    extractedPlanta = normalizePlantaLabel(prefixFloorMatch[1]);
    extractedPlaza = prefixFloorMatch[2];
  }

  if (explicitPlanta) {
    const canUnwrap =
      extractedPlanta &&
      extractedPlanta.toUpperCase() === explicitPlanta.toUpperCase() &&
      extractedPlaza !== cleanRawPlaza;
    return {
      plaza: canUnwrap ? extractedPlaza : cleanRawPlaza,
      planta: explicitPlanta,
      rawPlaza: cleanRawPlaza,
    };
  }

  return {
    plaza: extractedPlaza,
    planta: extractedPlanta,
    rawPlaza: cleanRawPlaza,
  };
}

/**
 * Divide una celda que puede contener una o múltiples matrículas.
 */
export function splitPlatesCell(rawValue) {
  const cleaned = cleanOptionalText(rawValue);
  if (!cleaned) return [];

  const primaryParts = cleaned
    .split(/[;,|\r\n\t/]+|\s+-\s+|\s{2,}/)
    .map((part) => part.trim())
    .filter(Boolean);

  const plates = [];
  const seen = new Set();

  for (const part of primaryParts) {
    // Si alguien pegó dos matrículas completas separadas por un solo espacio (ej. "1234ABC 5678DEF"),
    // las separamos sin romper el formato estándar con espacio ("1234 ABC").
    const spaceTokens = part.split(/\s+/);
    const shouldSplitSpaceTokens =
      spaceTokens.length > 1 &&
      spaceTokens.every((t) => {
        const canon = canonicalPlate(t);
        return canon.length >= 5 && /[A-Z]/.test(canon) && /\d/.test(canon);
      });

    const candidates = shouldSplitSpaceTokens ? spaceTokens : [part];
    for (const candidate of candidates) {
      const formatted = formatPlateDisplay(candidate);
      const canon = canonicalPlate(formatted);
      if (!canon) continue;
      if (EMPTY_VALUE_TOKENS.has(normalizeHeaderToken(formatted))) continue;
      if (!seen.has(canon)) {
        seen.add(canon);
        plates.push(formatted);
      }
    }
  }

  return plates;
}

/**
 * Decodifica un ArrayBuffer CSV soportando UTF-8 (con o sin BOM) y respaldo Windows-1252.
 */
export function decodeCsvBuffer(buffer) {
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const looksCorrupted = /\uFFFD|Ã[\x80-\xBF]|Â[\x80-\xBF]/.test(utf8Text);
  if (looksCorrupted) {
    try {
      return new TextDecoder('windows-1252').decode(buffer);
    } catch {
      return utf8Text;
    }
  }
  return utf8Text;
}

/**
 * Detecta automáticamente el delimitador más probable de un CSV (`,`, `;`, `\t`, `|`).
 */
export function detectDelimiter(text) {
  const sampleLines = String(text ?? '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 10);

  if (sampleLines.length === 0) return ',';

  const candidates = [';', ',', '\t', '|'];
  let bestDelimiter = ',';
  let bestScore = -1;

  for (const delim of candidates) {
    const counts = sampleLines.map((line) => countUnquotedOccurrences(line, delim));
    const total = counts.reduce((acc, n) => acc + n, 0);
    if (total === 0) continue;

    const nonZeroLines = counts.filter((n) => n > 0).length;
    const minCount = Math.min(...counts);
    const maxCount = Math.max(...counts);
    const consistencyBonus = minCount === maxCount ? 10 : 0;
    const score = nonZeroLines * 5 + total + consistencyBonus;

    if (score > bestScore) {
      bestScore = score;
      bestDelimiter = delim;
    }
  }

  return bestDelimiter;
}

function countUnquotedOccurrences(line, delimiter) {
  let inQuotes = false;
  let count = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch === delimiter) {
      count += 1;
    }
  }
  return count;
}

/**
 * Parsea texto CSV completo en filas respetando comillas, saltos de línea internos y comillas escapadas.
 */
export function parseCsvRows(rawText, delimiterOverride) {
  const text = String(rawText ?? '').replace(/^\uFEFF/, '');
  if (!text.trim()) {
    return { delimiter: ',', headers: [], rows: [] };
  }

  const delimiter = delimiterOverride || detectDelimiter(text);
  const rows = [];
  let currentRow = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField.trim());
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some((cell) => cell !== '')) {
    rows.push(currentRow);
  }

  if (rows.length === 0) {
    return { delimiter, headers: [], rows: [] };
  }

  const headers = rows[0].map((header, idx) => header || `Columna ${idx + 1}`);
  const dataRows = rows.slice(1).map((row) => {
    const padded = headers.map((_, idx) => (row[idx] !== undefined ? row[idx] : ''));
    return row.length > headers.length ? [...padded, ...row.slice(headers.length)] : padded;
  });

  return { delimiter, headers, rows: dataRows };
}

/**
 * Deduce automáticamente qué columna corresponde a plaza, planta, propietario, inquilino y matrícula(s).
 */
export function inferColumnMapping(headers) {
  const normalized = headers.map((h) => normalizeHeaderToken(h));

  const findSingleCol = (patterns) => {
    for (const pattern of patterns) {
      const idx = normalized.findIndex((h) => pattern.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const plazaCol = findSingleCol([
    /^plaza$/,
    /^n(um(ero)?)?\s*(de\s*)?plaza$/,
    /^plaza\s*(n|num|numero)?$/,
    /^garaje$/,
    /^parking$/,
    /^puesto$/,
    /^spot$/,
    /plaza/,
  ]);

  const plantaCol = findSingleCol([
    /^planta$/,
    /^n(um(ero)?)?\s*(de\s*)?planta$/,
    /^piso$/,
    /^nivel$/,
    /^sotano$/,
    /^floor$/,
    /^zona$/,
    /^bloque$/,
    /^sector$/,
    /^letra$/,
    /planta|piso|nivel|sotano|floor/,
  ]);

  const propietarioCol = findSingleCol([
    /^propietario$/,
    /^nombre\s*(del\s*)?propietario$/,
    /^titular$/,
    /^dueno$/,
    /^owner$/,
    /^propietaria$/,
    /propietari|titular|duen|owner/,
  ]);

  const inquilinoCol = findSingleCol([
    /^inquilino$/,
    /^nombre\s*(del\s*)?inquilino$/,
    /^arrendatario$/,
    /^tenant$/,
    /^ocupante$/,
    /^alquiler$/,
    /inquilin|arrendatari|tenant|ocupante/,
  ]);

  const matriculaCols = [];
  normalized.forEach((h, idx) => {
    if (
      /matricul|placa|vehicul|coche|plate/.test(h) &&
      idx !== plazaCol &&
      idx !== plantaCol &&
      idx !== propietarioCol &&
      idx !== inquilinoCol
    ) {
      matriculaCols.push(idx);
    }
  });

  // Fallback por si el CSV trae headers genéricos y las columnas están en orden estándar
  const unusedCols = headers.map((_, i) => i).filter(
    (i) =>
      i !== plazaCol &&
      i !== plantaCol &&
      i !== propietarioCol &&
      i !== inquilinoCol &&
      !matriculaCols.includes(i)
  );

  return {
    headerCount: headers.length,
    plazaCol: plazaCol !== -1 ? plazaCol : unusedCols[0] ?? 0,
    plantaCol,
    propietarioCol,
    inquilinoCol,
    matriculaCols,
  };
}

function buildSpotGroupKey(planta, plaza) {
  const normPlanta = String(planta || '').trim().toUpperCase();
  const trimPlaza = String(plaza || '').trim();
  const plazaKey = /^\d+$/.test(trimPlaza)
    ? `N:${Number.parseInt(trimPlaza, 10)}`
    : `S:${trimPlaza.toUpperCase()}`;
  return `${normPlanta}::${plazaKey}`;
}

/**
 * Construye los registros agrupados por plaza a partir de filas CSV y un mapeo de columnas.
 */
export function buildGarageRecords(rows, mapping) {
  const groups = new Map();
  let skippedRows = 0;

  for (const row of rows) {
    const rawPlaza = mapping.plazaCol >= 0 ? row[mapping.plazaCol] : '';
    const rawPlanta = mapping.plantaCol >= 0 ? row[mapping.plantaCol] : '';
    const rawPropietario =
      mapping.propietarioCol >= 0 ? cleanOptionalText(row[mapping.propietarioCol]) : '';
    const rawInquilino =
      mapping.inquilinoCol >= 0 ? cleanOptionalText(row[mapping.inquilinoCol]) : '';

    const extracted = extractPlazaAndPlanta(rawPlaza, rawPlanta);
    if (!extracted.plaza) {
      skippedRows += 1;
      continue;
    }

    const rowPlates = [];
    const matriculaCols = mapping.matriculaCols || [];
    for (const colIdx of matriculaCols) {
      const cell = row[colIdx];
      if (cell) {
        rowPlates.push(...splitPlatesCell(cell));
      }
    }
    // Si una fila trae columnas extra sin cabecera y la última cabecera mapeada era de matrículas
    if (
      mapping.headerCount > 0 &&
      row.length > mapping.headerCount &&
      matriculaCols.includes(mapping.headerCount - 1)
    ) {
      for (let extraIdx = mapping.headerCount; extraIdx < row.length; extraIdx += 1) {
        if (row[extraIdx]) {
          rowPlates.push(...splitPlatesCell(row[extraIdx]));
        }
      }
    }

    const key = buildSpotGroupKey(extracted.planta, extracted.plaza);
    if (!groups.has(key)) {
      groups.set(key, {
        id: key,
        plaza: extracted.plaza,
        rawPlaza: extracted.rawPlaza,
        planta: extracted.planta,
        propietario: rawPropietario,
        inquilino: rawInquilino,
        matriculas: [],
        _plateSet: new Set(),
      });
    }

    const entry = groups.get(key);

    // Conservar formato con ceros a la izquierda (ej. "0001" frente a "1")
    if (
      /^\d+$/.test(extracted.plaza) &&
      /^\d+$/.test(entry.plaza) &&
      extracted.plaza.length > entry.plaza.length
    ) {
      entry.plaza = extracted.plaza;
    }

    if (rawPropietario) {
      if (!entry.propietario) {
        entry.propietario = rawPropietario;
      } else if (
        normalizeHeaderToken(entry.propietario) !== normalizeHeaderToken(rawPropietario) &&
        !entry.propietario.includes(rawPropietario)
      ) {
        entry.propietario = `${entry.propietario} / ${rawPropietario}`;
      }
    }

    if (rawInquilino) {
      if (!entry.inquilino) {
        entry.inquilino = rawInquilino;
      } else if (
        normalizeHeaderToken(entry.inquilino) !== normalizeHeaderToken(rawInquilino) &&
        !entry.inquilino.includes(rawInquilino)
      ) {
        entry.inquilino = `${entry.inquilino} / ${rawInquilino}`;
      }
    }

    for (const plate of rowPlates) {
      const canon = canonicalPlate(plate);
      if (!entry._plateSet.has(canon)) {
        entry._plateSet.add(canon);
        entry.matriculas.push(plate);
      }
    }
  }

  const records = Array.from(groups.values()).map(({ _plateSet, ...record }) => record);
  records.sort(compareGarageRecords);

  return {
    records,
    skippedRows,
    totalRows: rows.length,
    floorAnalysis: analyzeFloorMode(records),
  };
}

function floorSortWeight(floor) {
  const value = String(floor || '').trim().toUpperCase();
  if (/^-?\d+$/.test(value)) {
    return { group: 1, num: Number.parseInt(value, 10), text: value };
  }
  const basementMatch = value.match(/^S{1,2}-?(\d+)$/i);
  if (basementMatch) {
    return { group: 1, num: -Number.parseInt(basementMatch[1], 10), text: value };
  }
  if (value === 'PB' || value === 'BAJA' || value === 'PLANTA BAJA') {
    return { group: 1, num: 0, text: value };
  }
  if (/^[A-ZÁÉÍÓÚÑ]+$/i.test(value)) {
    return { group: 2, num: 0, text: value };
  }
  const pMatch = value.match(/^P(\d+)$/i);
  if (pMatch) {
    return { group: 1, num: Number.parseInt(pMatch[1], 10), text: value };
  }
  return { group: 3, num: 0, text: value };
}

export function compareFloors(a, b) {
  const wa = floorSortWeight(a);
  const wb = floorSortWeight(b);
  if (wa.group !== wb.group) return wa.group - wb.group;
  if (wa.num !== wb.num) return wa.num - wb.num;
  return wa.text.localeCompare(wb.text, 'es', { numeric: true, sensitivity: 'base' });
}

export function compareGarageRecords(a, b) {
  if (a.planta !== b.planta) {
    if (!a.planta) return 1;
    if (!b.planta) return -1;
    return compareFloors(a.planta, b.planta);
  }
  return String(a.plaza).localeCompare(String(b.plaza), 'es', {
    numeric: true,
    sensitivity: 'base',
  });
}

/**
 * Analiza las plantas presentes y decide automáticamente si el filtro trabaja
 * por letras, por números o en modo mixto.
 */
export function analyzeFloorMode(records) {
  const countsByFloor = {};
  let unflooredCount = 0;

  for (const record of records) {
    const floor = String(record.planta ?? '').trim();
    if (!floor) {
      unflooredCount += 1;
      continue;
    }
    countsByFloor[floor] = (countsByFloor[floor] || 0) + 1;
  }

  const floors = Object.keys(countsByFloor).sort(compareFloors);
  if (floors.length === 0) {
    return {
      mode: 'none',
      label: 'Sin plantas detectadas',
      floors: [],
      countsByFloor: {},
      unflooredCount,
    };
  }

  const allNumbers = floors.every((f) => /^-?\d+$/.test(f));
  const allLetters = floors.every((f) => /^[A-ZÁÉÍÓÚÑ]+$/i.test(f));

  let mode = 'mixed';
  let label = 'Automático (Mixto)';
  if (allLetters) {
    mode = 'letters';
    label = 'Automático · Por letras';
  } else if (allNumbers) {
    mode = 'numbers';
    label = 'Automático · Por números';
  }

  return {
    mode,
    label,
    floors,
    countsByFloor,
    unflooredCount,
  };
}

/**
 * Fusiona un conjunto nuevo de plazas sobre las plazas existentes,
 * combinando matrículas únicas por plaza/planta.
 */
export function mergeGarageRecords(existingRecords, incomingRecords) {
  const byKey = new Map();

  const insertRecord = (rec) => {
    const key = buildSpotGroupKey(rec.planta, rec.plaza);
    if (!byKey.has(key)) {
      byKey.set(key, {
        id: key,
        plaza: rec.plaza,
        rawPlaza: rec.rawPlaza || rec.plaza,
        planta: rec.planta || '',
        propietario: rec.propietario || '',
        inquilino: rec.inquilino || '',
        matriculas: [],
        _plateSet: new Set(),
      });
    }
    const target = byKey.get(key);
    if (rec.propietario && !target.propietario) {
      target.propietario = rec.propietario;
    } else if (rec.propietario && target.propietario !== rec.propietario) {
      target.propietario = rec.propietario;
    }
    if (rec.inquilino !== undefined) {
      if (rec.inquilino) target.inquilino = rec.inquilino;
    }
    for (const plate of rec.matriculas || []) {
      const formatted = formatPlateDisplay(plate);
      const canon = canonicalPlate(formatted);
      if (canon && !target._plateSet.has(canon)) {
        target._plateSet.add(canon);
        target.matriculas.push(formatted);
      }
    }
  };

  existingRecords.forEach(insertRecord);
  incomingRecords.forEach(insertRecord);

  const merged = Array.from(byKey.values()).map(({ _plateSet, ...rest }) => rest);
  merged.sort(compareGarageRecords);
  return merged;
}

/**
 * Serializa los registros actuales a un CSV UTF-8 con BOM compatible con Excel.
 */
export function serializeRecordsToCsv(records) {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    // Evitar inyección de fórmulas en Excel sin alterar plantas negativas válidas como "-1"
    const isNegativeFloor = /^-\d+$/.test(str);
    const safe = !isNegativeFloor && /^[=+@\t\r]/.test(str) ? `'${str}` : str;
    if (/[;"\n\r]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const lines = ['Planta;Plaza;Propietario;Inquilino;Matriculas'];
  for (const r of records) {
    lines.push(
      [
        escapeCell(r.planta),
        escapeCell(r.plaza),
        escapeCell(r.propietario),
        escapeCell(r.inquilino),
        escapeCell((r.matriculas || []).join(', ')),
      ].join(';')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}
