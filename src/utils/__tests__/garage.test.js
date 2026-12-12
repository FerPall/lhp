import { describe, expect, it } from 'vitest';
import {
  analyzeFloorMode,
  buildGarageRecords,
  extractPlazaAndPlanta,
  inferColumnMapping,
  parseCsvRows,
  serializeRecordsToCsv,
} from '../garageParser';
import { filterGarageRecords, lookupPlateInGarage } from '../garageSearch';
import {
  TEST_LETTERS_CSV as SAMPLE_LETTERS_CSV,
  TEST_NUMBERS_CSV as SAMPLE_NUMBERS_CSV,
} from './fixtures';

describe('extractPlazaAndPlanta', () => {
  it('mantiene la planta explícita cuando viene en su propia columna', () => {
    expect(extractPlazaAndPlanta('0001', 'a')).toEqual({
      plaza: '0001',
      planta: 'A',
      rawPlaza: '0001',
    });
    expect(extractPlazaAndPlanta('0001', 'Planta -1')).toEqual({
      plaza: '0001',
      planta: '-1',
      rawPlaza: '0001',
    });
  });

  it('extrae automáticamente la planta por letra desde códigos como A-0001, 0001A o 0001-B', () => {
    expect(extractPlazaAndPlanta('A-0001', '')).toMatchObject({ plaza: '0001', planta: 'A' });
    expect(extractPlazaAndPlanta('0001A', '')).toMatchObject({ plaza: '0001', planta: 'A' });
    expect(extractPlazaAndPlanta('0002-B', '')).toMatchObject({ plaza: '0002', planta: 'B' });
  });

  it('extrae automáticamente la planta numérica desde códigos como -1-0001 o 2-0005', () => {
    expect(extractPlazaAndPlanta('-1-0001', '')).toMatchObject({ plaza: '0001', planta: '-1' });
    expect(extractPlazaAndPlanta('2-0005', '')).toMatchObject({ plaza: '0005', planta: '2' });
  });
});

describe('Importación CSV y detección automática de plantas', () => {
  it('importa CSV con plantas por letras, múltiples matrículas en celda e inquilino opcional', () => {
    const parsed = parseCsvRows(SAMPLE_LETTERS_CSV);
    const mapping = inferColumnMapping(parsed.headers);
    const result = buildGarageRecords(parsed.rows, mapping);

    expect(result.floorAnalysis.mode).toBe('letters');
    expect(result.floorAnalysis.floors).toEqual(['A', 'B', 'C']);

    const plazaA0001 = result.records.find((r) => r.planta === 'A' && r.plaza === '0001');
    expect(plazaA0001).toBeDefined();
    expect(plazaA0001.propietario).toBe('Carlos López García');
    expect(plazaA0001.inquilino).toBe('Marta Ruiz Serrano');
    expect(plazaA0001.matriculas).toEqual(['1234 ABC', '5678 DEF']);

    const plazaA0002 = result.records.find((r) => r.planta === 'A' && r.plaza === '0002');
    expect(plazaA0002.inquilino).toBe('');
  });

  it('cambia automáticamente el filtro a números al importar CSV con plantas numéricas y agrupa filas repetidas', () => {
    const parsed = parseCsvRows(SAMPLE_NUMBERS_CSV);
    const mapping = inferColumnMapping(parsed.headers);
    const result = buildGarageRecords(parsed.rows, mapping);

    expect(result.floorAnalysis.mode).toBe('numbers');
    expect(result.floorAnalysis.floors).toEqual(['-2', '-1', '1', '2']);

    const plazaMenos1 = result.records.find((r) => r.planta === '-1' && r.plaza === '0001');
    expect(plazaMenos1).toBeDefined();
    expect(plazaMenos1.matriculas).toEqual(['5060 QRS', '7080 TUV']);
  });

  it('soporta múltiples columnas de matrícula en un mismo CSV', () => {
    const csv = [
      'Plaza,Propietario,Inquilino,Matricula 1,Matricula 2',
      '0001A,Luis Pérez,Sin inquilino,1111AAA,2222BBB',
    ].join('\n');

    const parsed = parseCsvRows(csv);
    const mapping = inferColumnMapping(parsed.headers);
    const result = buildGarageRecords(parsed.rows, mapping);

    expect(result.records).toHaveLength(1);
    expect(result.records[0].planta).toBe('A');
    expect(result.records[0].plaza).toBe('0001');
    expect(result.records[0].inquilino).toBe('');
    expect(result.records[0].matriculas).toEqual(['1111AAA', '2222BBB']);
  });
});

describe('Búsqueda por matrícula, plaza y error de matrícula equivocada', () => {
  const parsed = parseCsvRows(SAMPLE_LETTERS_CSV);
  const { records } = buildGarageRecords(parsed.rows, inferColumnMapping(parsed.headers));

  it('devuelve la plaza asociada al buscar por matrícula ignorando espacios y mayúsculas', () => {
    const lookup = lookupPlateInGarage(records, '5678def');
    expect(lookup.status).toBe('found');
    expect(lookup.exactMatches).toHaveLength(1);
    expect(lookup.exactMatches[0].record.plaza).toBe('0001');
    expect(lookup.exactMatches[0].record.planta).toBe('A');
    expect(lookup.exactMatches[0].record.matriculas).toEqual(['1234 ABC', '5678 DEF']);
  });

  it('devuelve error de Matrícula equivocada cuando no está asociada a ninguna plaza', () => {
    const lookup = lookupPlateInGarage(records, '9999ZZZ');
    expect(lookup.status).toBe('error');
    expect(lookup.errorMessage).toMatch(/Matrícula equivocada/i);

    const strictPartial = lookupPlateInGarage(records, '1234', { strict: true });
    expect(strictPartial.status).toBe('error');
    expect(strictPartial.errorMessage).toMatch(/Matrícula equivocada/i);
    expect(strictPartial.partialMatches.length).toBeGreaterThan(0);
  });

  it('filtra por planta y número de plaza devolviendo todas las matrículas de esa plaza', () => {
    const onlyA0001 = filterGarageRecords(records, {
      selectedPlanta: 'A',
      plazaQuery: '0001',
    });
    expect(onlyA0001).toHaveLength(1);
    expect(onlyA0001[0].matriculas).toEqual(['1234 ABC', '5678 DEF']);

    const numeric1 = filterGarageRecords(records, {
      selectedPlanta: 'A',
      plazaQuery: '1',
    });
    expect(numeric1[0].plaza).toBe('0001');
    expect(numeric1[0].matriculas).toEqual(['1234 ABC', '5678 DEF']);
  });

  it('exporta y vuelve a analizar los datos manteniendo integridad', () => {
    const csvOut = serializeRecordsToCsv(records);
    const reparsed = parseCsvRows(csvOut);
    const rebuilt = buildGarageRecords(reparsed.rows, inferColumnMapping(reparsed.headers));
    expect(rebuilt.records).toHaveLength(records.length);
    expect(analyzeFloorMode(rebuilt.records).mode).toBe('letters');
  });
});
