import { canonicalPlate, extractPlazaAndPlanta, normalizeHeaderToken } from './garageParser';

/**
 * Busca una matrícula en todo el registro del garaje.
 * Si no existe ninguna plaza asociada a esa matrícula, devuelve estado 'error' ("Matrícula equivocada").
 */
export function lookupPlateInGarage(records, plateQuery, { strict = false } = {}) {
  const raw = String(plateQuery ?? '').trim();
  const q = canonicalPlate(raw);

  if (!q) {
    return {
      status: 'empty',
      query: '',
      canonicalQuery: '',
      exactMatches: [],
      partialMatches: [],
      errorMessage: '',
    };
  }

  const exactMatches = [];
  const partialMatches = [];

  for (const record of records) {
    const plates = record.matriculas || [];
    const exactPlate = plates.find((p) => canonicalPlate(p) === q);
    if (exactPlate) {
      exactMatches.push({
        record,
        matchedPlate: exactPlate,
      });
      continue;
    }

    const partialPlate = plates.find((p) => canonicalPlate(p).includes(q));
    if (partialPlate) {
      partialMatches.push({
        record,
        matchedPlate: partialPlate,
      });
    }
  }

  if (exactMatches.length > 0) {
    return {
      status: 'found',
      query: raw.toUpperCase(),
      canonicalQuery: q,
      exactMatches,
      partialMatches,
      errorMessage: '',
    };
  }

  if (!strict && partialMatches.length > 0) {
    return {
      status: 'partial',
      query: raw.toUpperCase(),
      canonicalQuery: q,
      exactMatches: [],
      partialMatches,
      errorMessage: '',
    };
  }

  return {
    status: 'error',
    query: raw.toUpperCase(),
    canonicalQuery: q,
    exactMatches: [],
    partialMatches,
    errorMessage: `Matrícula equivocada: la matrícula «${raw.toUpperCase()}» no está asociada a ninguna plaza del garaje.`,
  };
}

/**
 * Evalúa si un registro coincide con el filtro de número de plaza.
 * Soporta formatos como "0001", "1", "A-0001", "0001A", "-1-0001".
 */
export function matchesPlazaQuery(record, plazaQuery) {
  const raw = String(plazaQuery ?? '').trim();
  if (!raw) return { matched: true, exact: false };

  const normQuery = raw.toUpperCase();
  const plazaUpper = String(record.plaza ?? '').toUpperCase();
  const rawPlazaUpper = String(record.rawPlaza ?? '').toUpperCase();
  const fullCodeUpper = record.planta
    ? `${String(record.planta).toUpperCase()}-${plazaUpper}`
    : plazaUpper;

  // Caso: búsqueda puramente numérica ("0001" o "1")
  if (/^\d+$/.test(normQuery)) {
    const queryNum = Number.parseInt(normQuery, 10);
    const plazaIsNumeric = /^\d+$/.test(plazaUpper);

    if (plazaUpper === normQuery) {
      return { matched: true, exact: true };
    }
    if (plazaIsNumeric && Number.parseInt(plazaUpper, 10) === queryNum) {
      return { matched: true, exact: true };
    }
    // Si el usuario escribe ceros delante ("0001"), evitamos falsos positivos con "10" salvo coincidencia exacta
    if (normQuery.startsWith('0') && normQuery.length > 1) {
      return {
        matched: plazaUpper.includes(normQuery) || rawPlazaUpper.includes(normQuery),
        exact: false,
      };
    }

    const unpaddedPlaza = plazaIsNumeric ? String(Number.parseInt(plazaUpper, 10)) : plazaUpper;
    const matched =
      plazaUpper.includes(normQuery) ||
      unpaddedPlaza.includes(normQuery) ||
      rawPlazaUpper.includes(normQuery);

    return { matched, exact: false };
  }

  // Caso: búsqueda combinada tipo "A-0001" o "0001A"
  const parsed = extractPlazaAndPlanta(raw, '');
  if (parsed.planta && parsed.plaza) {
    const recordPlanta = String(record.planta ?? '').toUpperCase();
    const plantaMatch = recordPlanta === parsed.planta.toUpperCase();
    if (plantaMatch) {
      const sub = matchesPlazaQuery(record, parsed.plaza);
      if (sub.matched) {
        return { matched: true, exact: sub.exact };
      }
    }
  }

  const exact =
    plazaUpper === normQuery ||
    rawPlazaUpper === normQuery ||
    fullCodeUpper === normQuery;

  const matched =
    exact ||
    plazaUpper.includes(normQuery) ||
    rawPlazaUpper.includes(normQuery) ||
    fullCodeUpper.includes(normQuery);

  return { matched, exact };
}

/**
 * Filtra y ordena los registros del garaje según planta, plaza, matrícula y persona/estado.
 */
export function filterGarageRecords(
  records,
  {
    selectedPlanta = 'ALL',
    plazaQuery = '',
    plateQuery = '',
    personQuery = '',
    tenantFilter = 'all',
  } = {}
) {
  const normPlate = canonicalPlate(plateQuery);
  const normPerson = normalizeHeaderToken(personQuery);
  const hasPlazaQuery = String(plazaQuery ?? '').trim() !== '';

  const matchedItems = [];

  for (const record of records) {
    // 1. Filtro por planta
    if (selectedPlanta === 'NONE') {
      if (record.planta) continue;
    } else if (selectedPlanta !== 'ALL') {
      if (String(record.planta ?? '').toUpperCase() !== String(selectedPlanta).toUpperCase()) {
        continue;
      }
    }

    // 2. Filtro por estado de inquilino
    const hasTenant = Boolean(String(record.inquilino ?? '').trim());
    if (tenantFilter === 'with_tenant' && !hasTenant) continue;
    if (tenantFilter === 'owner_only' && hasTenant) continue;

    // 3. Filtro por número de plaza
    const plazaMatch = matchesPlazaQuery(record, plazaQuery);
    if (!plazaMatch.matched) continue;

    // 4. Filtro por matrícula
    let exactPlateMatch = false;
    if (normPlate) {
      const plates = record.matriculas || [];
      exactPlateMatch = plates.some((p) => canonicalPlate(p) === normPlate);
      const anyPlateMatch =
        exactPlateMatch || plates.some((p) => canonicalPlate(p).includes(normPlate));
      if (!anyPlateMatch) continue;
    }

    // 5. Filtro por propietario o inquilino
    if (normPerson) {
      const ownerNorm = normalizeHeaderToken(record.propietario);
      const tenantNorm = normalizeHeaderToken(record.inquilino);
      if (!ownerNorm.includes(normPerson) && !tenantNorm.includes(normPerson)) {
        continue;
      }
    }

    matchedItems.push({
      record,
      exactPlaza: hasPlazaQuery && plazaMatch.exact,
      exactPlate: Boolean(normPlate) && exactPlateMatch,
    });
  }

  if (hasPlazaQuery || normPlate) {
    matchedItems.sort((a, b) => {
      if (a.exactPlate !== b.exactPlate) return a.exactPlate ? -1 : 1;
      if (a.exactPlaza !== b.exactPlaza) return a.exactPlaza ? -1 : 1;
      return 0;
    });
  }

  return matchedItems.map((item) => item.record);
}
