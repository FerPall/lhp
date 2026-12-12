import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Car,
  Check,
  Download,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  analyzeFloorMode,
  compareGarageRecords,
  decodeCsvBuffer,
  mergeGarageRecords,
  serializeRecordsToCsv,
} from './utils/garageParser';
import { filterGarageRecords, lookupPlateInGarage } from './utils/garageSearch';
import { FloorFilterBar } from './components/FloorFilterBar';
import { PlateLookupPanel } from './components/PlateLookupPanel';
import { GarageRecordsView } from './components/GarageRecordsView';
import { CsvImportModal } from './components/CsvImportModal';
import { SpotEditorModal } from './components/SpotEditorModal';

const STORAGE_KEY = 'garage_control_records_v1';
const SOURCE_STORAGE_KEY = 'garage_control_source_v1';
const CSV_TEMPLATE_HEADERS = 'Planta;Plaza;Propietario;Inquilino;Matriculas\r\n';

function loadInitialRecords() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Si falla el almacenamiento local, iniciamos vacío
  }
  return [];
}

function loadInitialSource() {
  try {
    const saved = localStorage.getItem(SOURCE_STORAGE_KEY);
    if (saved) return saved;
  } catch {
    // noop
  }
  return 'Sin datos cargados';
}

export default function App() {
  const [records, setRecords] = useState(loadInitialRecords);
  const [sourceName, setSourceName] = useState(loadInitialSource);
  const [selectedPlanta, setSelectedPlanta] = useState('ALL');
  const [plazaQuery, setPlazaQuery] = useState('');
  const [plateQuery, setPlateQuery] = useState('');
  const [personQuery, setPersonQuery] = useState('');
  const [tenantFilter, setTenantFilter] = useState('all');
  const [viewMode, setViewMode] = useState('table');

  const [importModalOpen, setImportModalOpen] = useState(false);
  const [pendingCsvFile, setPendingCsvFile] = useState(null);
  const [editingSpot, setEditingSpot] = useState(null);
  const [spotModalOpen, setSpotModalOpen] = useState(false);
  const [globalDragging, setGlobalDragging] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      localStorage.setItem(SOURCE_STORAGE_KEY, sourceName);
    } catch {
      // Ignorar si el navegador restringe localStorage
    }
  }, [records, sourceName]);

  useEffect(() => {
    if (!toastMessage) return undefined;
    const timer = setTimeout(() => setToastMessage(''), 2600);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const floorAnalysis = useMemo(() => analyzeFloorMode(records), [records]);

  // Si cambian los datos y la planta seleccionada ya no existe, volver a "Todas" automáticamente
  useEffect(() => {
    if (selectedPlanta === 'ALL') return;
    if (selectedPlanta === 'NONE') {
      if (floorAnalysis.unflooredCount === 0) setSelectedPlanta('ALL');
      return;
    }
    const stillExists = floorAnalysis.floors.some(
      (f) => f.toUpperCase() === String(selectedPlanta).toUpperCase()
    );
    if (!stillExists) {
      setSelectedPlanta('ALL');
    }
  }, [floorAnalysis, selectedPlanta]);

  const plateLookup = useMemo(
    () => lookupPlateInGarage(records, plateQuery, { strict: false }),
    [records, plateQuery]
  );

  const filteredRecords = useMemo(
    () =>
      filterGarageRecords(records, {
        selectedPlanta,
        plazaQuery,
        plateQuery,
        personQuery,
        tenantFilter,
      }),
    [records, selectedPlanta, plazaQuery, plateQuery, personQuery, tenantFilter]
  );

  const stats = useMemo(() => {
    const totalPlates = records.reduce((sum, r) => sum + (r.matriculas?.length || 0), 0);
    const withTenant = records.filter((r) => Boolean(String(r.inquilino || '').trim())).length;
    return {
      totalPlazas: records.length,
      totalPlates,
      withTenant,
      floorCount: floorAnalysis.floors.length,
    };
  }, [records, floorAnalysis]);

  const showToast = (msg) => setToastMessage(msg);

  const handleCopyPlate = async (plate) => {
    try {
      await navigator.clipboard.writeText(plate);
      showToast(`Matrícula ${plate} copiada`);
    } catch {
      showToast(`Matrícula ${plate}`);
    }
  };

  const handleConfirmImport = ({ records: importedRecords, mode, fileName }) => {
    if (mode === 'merge') {
      setRecords((prev) => mergeGarageRecords(prev, importedRecords));
      setSourceName(`Fusionado: ${fileName}`);
      showToast(`Fusionadas ${importedRecords.length} plazas desde ${fileName}`);
    } else {
      setRecords(importedRecords);
      setSourceName(`CSV: ${fileName}`);
      setSelectedPlanta('ALL');
      showToast(`Importadas ${importedRecords.length} plazas desde ${fileName}`);
    }
    setImportModalOpen(false);
    setPendingCsvFile(null);
  };

  const handleExportCsv = () => {
    const csvContent = serializeRecordsToCsv(records);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'control-garaje.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('CSV exportado correctamente');
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([`\uFEFF${CSV_TEMPLATE_HEADERS}`], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'plantilla-garaje.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Plantilla CSV descargada');
  };

  const handleSaveSpot = (spotData) => {
    setRecords((prev) => {
      const next = prev.filter((item) => item.id !== spotData.previousId);
      const merged = mergeGarageRecords(next, [
        {
          planta: spotData.planta,
          plaza: spotData.plaza,
          rawPlaza: spotData.rawPlaza,
          propietario: spotData.propietario,
          inquilino: spotData.inquilino,
          matriculas: spotData.matriculas,
        },
      ]);
      return merged.sort(compareGarageRecords);
    });
    setSpotModalOpen(false);
    setEditingSpot(null);
    showToast(`Plaza ${spotData.plaza} guardada`);
  };

  const handleDeleteSpot = (spot) => {
    setRecords((prev) => prev.filter((item) => item.id !== spot.id));
    showToast(`Plaza ${spot.plaza} eliminada`);
  };

  const handleClearAll = () => {
    setRecords([]);
    setSourceName('Sin datos cargados');
    setSelectedPlanta('ALL');
    setPlazaQuery('');
    setPlateQuery('');
    setPersonQuery('');
    showToast('Listado vaciado');
  };

  // Arrastrar un CSV en cualquier lugar de la pantalla abre la vista previa de importación
  const handleWindowDragOver = (e) => {
    if (importModalOpen) return;
    if (e.dataTransfer?.types?.includes('Files')) {
      e.preventDefault();
      setGlobalDragging(true);
    }
  };

  const handleWindowDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setGlobalDragging(false);
  };

  const handleWindowDrop = async (e) => {
    if (importModalOpen) return;
    e.preventDefault();
    setGlobalDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const text = decodeCsvBuffer(buffer);
    setPendingCsvFile({ name: file.name, text });
    setImportModalOpen(true);
  };

  return (
    <div
      className="app-shell"
      onDragOver={handleWindowDragOver}
      onDragLeave={handleWindowDragLeave}
      onDrop={handleWindowDrop}
    >
      {globalDragging && (
        <div className="global-drag-overlay">
          <div className="global-drag-card">
            <Upload size={34} color="#1d4ed8" />
            <h3 style={{ margin: '10px 0 4px' }}>Suelta el archivo CSV aquí</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Se abrirá la vista previa para confirmar columnas y plantas
            </p>
          </div>
        </div>
      )}

      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <ShieldCheck size={24} />
            </div>
            <div>
              <h1>Control de Garaje · Plazas y Matrículas</h1>
              <p>
                Gestión de accesos, propietarios, inquilinos y detección automática de plantas
              </p>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => {
                setPendingCsvFile(null);
                setImportModalOpen(true);
              }}
            >
              <Upload size={16} />
              Importar CSV
            </button>
            <button
              type="button"
              className="btn btn-dark-ghost"
              onClick={handleExportCsv}
              disabled={records.length === 0}
            >
              <Download size={16} />
              Exportar CSV
            </button>
            {records.length > 0 && (
              <button
                type="button"
                className="btn btn-dark-ghost"
                onClick={handleClearAll}
                title="Vaciar todas las plazas"
              >
                <Trash2 size={16} />
                Vaciar
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="app-container">
        {/* Barra de origen y privacidad local */}
        <div className="demo-bar">
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <span>
              <strong>Origen activo:</strong> {sourceName}
            </span>
            <span className="floor-pill" title="El archivo CSV se procesa y guarda únicamente en tu navegador">
              <Lock size={13} />
              100% local · El CSV no se sube a ninguna web
            </span>
          </div>
          <div className="demo-actions">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ padding: '6px 11px', fontSize: '0.8rem' }}
              onClick={handleDownloadTemplate}
            >
              <Download size={14} />
              Plantilla CSV vacía
            </button>
          </div>
        </div>

        {/* KPIs */}
        <section className="stats-grid" aria-label="Resumen del garaje">
          <div className="stat-card">
            <div>
              <div className="stat-label">Plazas registradas</div>
              <div className="stat-value">{stats.totalPlazas}</div>
              <div className="stat-sub">Mostrando {filteredRecords.length} tras filtros</div>
            </div>
            <div className="stat-icon blue">
              <Building2 size={21} />
            </div>
          </div>

          <div className="stat-card">
            <div>
              <div className="stat-label">Matrículas activas</div>
              <div className="stat-value">{stats.totalPlates}</div>
              <div className="stat-sub">Asociadas a plazas</div>
            </div>
            <div className="stat-icon green">
              <Car size={21} />
            </div>
          </div>

          <div className="stat-card">
            <div>
              <div className="stat-label">Plazas con inquilino</div>
              <div className="stat-value">{stats.withTenant}</div>
              <div className="stat-sub">
                {stats.totalPlazas - stats.withTenant} solo propietario
              </div>
            </div>
            <div className="stat-icon amber">
              <KeyRound size={21} />
            </div>
          </div>

          <div className="stat-card">
            <div>
              <div className="stat-label">Plantas detectadas</div>
              <div className="stat-value">{stats.floorCount}</div>
              <div className="stat-sub">{floorAnalysis.label}</div>
            </div>
            <div className="stat-icon slate">
              <Layers size={21} />
            </div>
          </div>
        </section>

        {/* Buscador por Matrícula y Filtro por N.º de Plaza */}
        <PlateLookupPanel
          plateQuery={plateQuery}
          onPlateQueryChange={setPlateQuery}
          plateLookup={plateLookup}
          plazaQuery={plazaQuery}
          onPlazaQueryChange={setPlazaQuery}
          personQuery={personQuery}
          onPersonQueryChange={setPersonQuery}
          tenantFilter={tenantFilter}
          onTenantFilterChange={setTenantFilter}
          filteredRecords={filteredRecords}
          selectedPlanta={selectedPlanta}
          onJumpToPlanta={setSelectedPlanta}
          onCopyPlate={handleCopyPlate}
        />

        {/* Filtro automático por plantas (letras o números) */}
        <FloorFilterBar
          floorAnalysis={floorAnalysis}
          selectedPlanta={selectedPlanta}
          onSelectPlanta={setSelectedPlanta}
          totalCount={records.length}
        />

        {/* Tabla / Tarjetas de Plazas */}
        <GarageRecordsView
          records={filteredRecords}
          totalRecords={records.length}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          plateQuery={plateQuery}
          onCopyPlate={handleCopyPlate}
          onEditSpot={(spot) => {
            setEditingSpot(spot);
            setSpotModalOpen(true);
          }}
          onDeleteSpot={handleDeleteSpot}
          onAddSpot={() => {
            setEditingSpot(null);
            setSpotModalOpen(true);
          }}
          onOpenImport={() => {
            setPendingCsvFile(null);
            setImportModalOpen(true);
          }}
        />
      </main>

      <CsvImportModal
        isOpen={importModalOpen}
        initialFileData={pendingCsvFile}
        hasExistingRecords={records.length > 0}
        onClose={() => {
          setImportModalOpen(false);
          setPendingCsvFile(null);
        }}
        onConfirmImport={handleConfirmImport}
      />

      <SpotEditorModal
        isOpen={spotModalOpen}
        spot={editingSpot}
        onClose={() => {
          setSpotModalOpen(false);
          setEditingSpot(null);
        }}
        onSave={handleSaveSpot}
      />

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          <Check size={16} color="#34d399" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
