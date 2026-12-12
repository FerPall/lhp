import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import App from '../../App';
import { PlateLookupPanel } from '../../components/PlateLookupPanel';
import { FloorFilterBar } from '../../components/FloorFilterBar';
import { CsvImportModal } from '../../components/CsvImportModal';
import { SpotEditorModal } from '../../components/SpotEditorModal';
import {
  TEST_LETTERS_CSV as SAMPLE_LETTERS_CSV,
  TEST_NUMBERS_CSV as SAMPLE_NUMBERS_CSV,
} from './fixtures';
import { buildGarageRecords, inferColumnMapping, parseCsvRows } from '../garageParser';
import { lookupPlateInGarage } from '../garageSearch';

describe('Renderizado de componentes React', () => {
  it('renderiza App inicialmente vacío de datos falsos y con aviso 100% local', () => {
    const html = renderToStaticMarkup(<App />);
    expect(html).toContain('Control de Garaje');
    expect(html).toContain('100% local');
    expect(html).toContain('No hay plazas cargadas todavía');
  });

  it('muestra el error Matrícula equivocada en PlateLookupPanel cuando la matrícula no existe', () => {
    const parsed = parseCsvRows(SAMPLE_LETTERS_CSV);
    const { records } = buildGarageRecords(parsed.rows, inferColumnMapping(parsed.headers));
    const plateLookup = lookupPlateInGarage(records, '9999ZZZ');

    const html = renderToStaticMarkup(
      <PlateLookupPanel
        plateQuery="9999ZZZ"
        onPlateQueryChange={() => {}}
        plateLookup={plateLookup}
        plazaQuery=""
        onPlazaQueryChange={() => {}}
        personQuery=""
        onPersonQueryChange={() => {}}
        tenantFilter="all"
        onTenantFilterChange={() => {}}
        filteredRecords={records}
        selectedPlanta="ALL"
        onJumpToPlanta={() => {}}
        onCopyPlate={() => {}}
      />
    );

    expect(html).toContain('Matrícula equivocada');
    expect(html).toContain('9999ZZZ');
  });

  it('muestra la plaza encontrada al buscar una matrícula válida', () => {
    const parsed = parseCsvRows(SAMPLE_LETTERS_CSV);
    const { records } = buildGarageRecords(parsed.rows, inferColumnMapping(parsed.headers));
    const plateLookup = lookupPlateInGarage(records, '5678def');

    const html = renderToStaticMarkup(
      <PlateLookupPanel
        plateQuery="5678def"
        onPlateQueryChange={() => {}}
        plateLookup={plateLookup}
        plazaQuery=""
        onPlazaQueryChange={() => {}}
        personQuery=""
        onPersonQueryChange={() => {}}
        tenantFilter="all"
        onTenantFilterChange={() => {}}
        filteredRecords={records}
        selectedPlanta="ALL"
        onJumpToPlanta={() => {}}
        onCopyPlate={() => {}}
      />
    );

    expect(html).toContain('Matrícula verificada');
    expect(html).toContain('Plaza 0001');
    expect(html).toContain('Planta A');
    expect(html).toContain('1234 ABC');
    expect(html).toContain('5678 DEF');
  });

  it('renderiza FloorFilterBar en modo numérico al usar plantas por números', () => {
    const parsed = parseCsvRows(SAMPLE_NUMBERS_CSV);
    const built = buildGarageRecords(parsed.rows, inferColumnMapping(parsed.headers));

    const html = renderToStaticMarkup(
      <FloorFilterBar
        floorAnalysis={built.floorAnalysis}
        selectedPlanta="ALL"
        onSelectPlanta={() => {}}
        totalCount={built.records.length}
      />
    );

    expect(html).toContain('Automático · Por números');
    expect(html).toContain('Planta -2');
    expect(html).toContain('Planta -1');
    expect(html).toContain('Planta 1');
    expect(html).toContain('Planta 2');
  });

  it('renderiza los modales de importación CSV y edición de plaza sin errores', () => {
    const importHtml = renderToStaticMarkup(
      <CsvImportModal
        isOpen
        initialFileData={{ name: 'garaje.csv', text: SAMPLE_LETTERS_CSV }}
        hasExistingRecords
        onClose={() => {}}
        onConfirmImport={() => {}}
      />
    );
    expect(importHtml).toContain('Importar registro desde CSV');

    const editorHtml = renderToStaticMarkup(
      <SpotEditorModal
        isOpen
        spot={null}
        onClose={() => {}}
        onSave={() => {}}
      />
    );
    expect(editorHtml).toContain('Añadir nueva plaza');
  });
});
