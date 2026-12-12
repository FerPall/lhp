import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  buildGarageRecords,
  decodeCsvBuffer,
  inferColumnMapping,
  parseCsvRows,
} from '../utils/garageParser';
import { LicensePlateBadge } from './LicensePlateBadge';

export function CsvImportModal({
  isOpen,
  initialFileData,
  hasExistingRecords,
  onClose,
  onConfirmImport,
}) {
  const fileInputRef = useRef(null);
  const [fileName, setFileName] = useState('');
  const [rawText, setRawText] = useState('');
  const [delimiterMode, setDelimiterMode] = useState('auto');
  const [importMode, setImportMode] = useState('replace');
  const [mapping, setMapping] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [parseError, setParseError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (initialFileData?.text) {
      setFileName(initialFileData.name || 'archivo.csv');
      setRawText(initialFileData.text);
      setDelimiterMode('auto');
      setMapping(null);
      setParseError('');
    } else if (!rawText) {
      setFileName('');
      setParseError('');
    }
  }, [isOpen, initialFileData]);

  const parsedCsv = useMemo(() => {
    if (!rawText) return null;
    try {
      const delim = delimiterMode === 'auto' ? undefined : delimiterMode;
      return parseCsvRows(rawText, delim);
    } catch {
      return null;
    }
  }, [rawText, delimiterMode]);

  useEffect(() => {
    if (!parsedCsv || parsedCsv.headers.length === 0) {
      setMapping(null);
      return;
    }
    setMapping(inferColumnMapping(parsedCsv.headers));
  }, [parsedCsv]);

  const previewBuild = useMemo(() => {
    if (!parsedCsv || !mapping || parsedCsv.rows.length === 0) return null;
    return buildGarageRecords(parsedCsv.rows, mapping);
  }, [parsedCsv, mapping]);

  if (!isOpen) return null;

  const readSelectedFile = async (file) => {
    if (!file) return;
    setParseError('');
    try {
      const buffer = await file.arrayBuffer();
      const text = decodeCsvBuffer(buffer);
      if (!text.trim()) {
        setParseError('El archivo seleccionado está vacío.');
        return;
      }
      setFileName(file.name);
      setRawText(text);
      setDelimiterMode('auto');
    } catch {
      setParseError('No se pudo leer el archivo CSV seleccionado.');
    }
  };

  const handleToggleMatriculaCol = (colIndex) => {
    if (!mapping) return;
    const exists = mapping.matriculaCols.includes(colIndex);
    const nextCols = exists
      ? mapping.matriculaCols.filter((c) => c !== colIndex)
      : [...mapping.matriculaCols, colIndex].sort((a, b) => a - b);
    setMapping({ ...mapping, matriculaCols: nextCols });
  };

  const handleConfirm = () => {
    if (!previewBuild || previewBuild.records.length === 0) return;
    onConfirmImport({
      records: previewBuild.records,
      mode: importMode,
      fileName,
    });
    setRawText('');
    setFileName('');
    setMapping(null);
  };

  const handleClose = () => {
    setRawText('');
    setFileName('');
    setMapping(null);
    setParseError('');
    onClose();
  };

  const headers = parsedCsv?.headers || [];
  const totalMatriculas =
    previewBuild?.records.reduce((sum, r) => sum + r.matriculas.length, 0) || 0;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="csv-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="csv-modal-title">
            <FileSpreadsheet size={20} color="#1d4ed8" />
            Importar registro desde CSV
          </h2>
          <button type="button" className="btn-icon" onClick={handleClose} aria-label="Cerrar">
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <div
            className={`dropzone${isDragging ? ' dragging' : ''}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              readSelectedFile(file);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                readSelectedFile(file);
                e.target.value = '';
              }}
            />
            <Upload size={26} color="#1d4ed8" />
            <div style={{ marginTop: 8, fontWeight: 700, fontSize: '0.94rem' }}>
              {fileName
                ? `Archivo cargado: ${fileName}`
                : 'Haz clic o arrastra aquí tu archivo .CSV'}
            </div>
            <div style={{ marginTop: 4, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Detecta automáticamente separadores (, ; tab), tildes UTF-8/Excel, plantas por letras
              o números y múltiples matrículas por plaza.
            </div>
          </div>

          {parseError && (
            <div className="result-banner error">
              <div className="result-title-group">
                <AlertTriangle size={17} />
                <span>{parseError}</span>
              </div>
            </div>
          )}

          {parsedCsv && mapping && (
            <>
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <span className="floor-pill">
                    Delimitador: {parsedCsv.delimiter === '\t' ? 'Tabulador' : `"${parsedCsv.delimiter}"`}
                  </span>
                  <span className="floor-pill">{parsedCsv.rows.length} filas leídas</span>
                  {previewBuild && (
                    <span className="mode-badge">
                      <Sparkles size={13} />
                      {previewBuild.floorAnalysis.label}
                      {previewBuild.floorAnalysis.floors.length > 0
                        ? ` (${previewBuild.floorAnalysis.floors.join(', ')})`
                        : ''}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <label htmlFor="delim-select" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                    Separador:
                  </label>
                  <select
                    id="delim-select"
                    className="select-input"
                    style={{ width: 'auto', height: 34 }}
                    value={delimiterMode}
                    onChange={(e) => setDelimiterMode(e.target.value)}
                  >
                    <option value="auto">Automático</option>
                    <option value=";">Punto y coma (;)</option>
                    <option value=",">Coma (,)</option>
                    <option value={'\t'}>Tabulador</option>
                    <option value="|">Barra vertical (|)</option>
                  </select>
                </div>
              </div>

              {/* Mapeo de columnas */}
              <div className="mapping-grid">
                <div className="field-group">
                  <label htmlFor="map-plaza">Columna N.º de Plaza *</label>
                  <select
                    id="map-plaza"
                    className="select-input"
                    value={mapping.plazaCol}
                    onChange={(e) =>
                      setMapping({ ...mapping, plazaCol: Number(e.target.value) })
                    }
                  >
                    {headers.map((h, i) => (
                      <option key={`${h}-${i}`} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="map-planta">Columna Planta (opcional · auto-extrae si no hay)</label>
                  <select
                    id="map-planta"
                    className="select-input"
                    value={mapping.plantaCol}
                    onChange={(e) =>
                      setMapping({ ...mapping, plantaCol: Number(e.target.value) })
                    }
                  >
                    <option value={-1}>Extraer automáticamente de la plaza</option>
                    {headers.map((h, i) => (
                      <option key={`${h}-${i}`} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="map-prop">Columna Propietario</label>
                  <select
                    id="map-prop"
                    className="select-input"
                    value={mapping.propietarioCol}
                    onChange={(e) =>
                      setMapping({ ...mapping, propietarioCol: Number(e.target.value) })
                    }
                  >
                    <option value={-1}>Sin columna</option>
                    {headers.map((h, i) => (
                      <option key={`${h}-${i}`} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field-group">
                  <label htmlFor="map-inq">Columna Inquilino (si lo tiene)</label>
                  <select
                    id="map-inq"
                    className="select-input"
                    value={mapping.inquilinoCol}
                    onChange={(e) =>
                      setMapping({ ...mapping, inquilinoCol: Number(e.target.value) })
                    }
                  >
                    <option value={-1}>Sin columna</option>
                    {headers.map((h, i) => (
                      <option key={`${h}-${i}`} value={i}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label>Columna(s) de Matrículas (puedes marcar varias si vienen separadas)</label>
                <div className="checkbox-pills">
                  {headers.map((h, i) => {
                    const checked = mapping.matriculaCols.includes(i);
                    return (
                      <button
                        key={`${h}-${i}`}
                        type="button"
                        className={`checkbox-pill${checked ? ' checked' : ''}`}
                        onClick={() => handleToggleMatriculaCol(i)}
                      >
                        <input type="checkbox" checked={checked} readOnly />
                        <span>{h}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasExistingRecords && (
                <div className="field-group">
                  <label>Modo de importación</label>
                  <div className="segmented" style={{ alignSelf: 'flex-start' }}>
                    <button
                      type="button"
                      className={`segmented-btn${importMode === 'replace' ? ' active' : ''}`}
                      onClick={() => setImportMode('replace')}
                    >
                      Reemplazar listado actual
                    </button>
                    <button
                      type="button"
                      className={`segmented-btn${importMode === 'merge' ? ' active' : ''}`}
                      onClick={() => setImportMode('merge')}
                    >
                      Fusionar con existentes
                    </button>
                  </div>
                </div>
              )}

              {previewBuild && (
                <div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: 8,
                      fontSize: '0.84rem',
                      fontWeight: 700,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <CheckCircle2 size={16} color="#059669" />
                      Vista previa: {previewBuild.records.length} plazas agrupadas y{' '}
                      {totalMatriculas} matrículas
                    </span>
                    {previewBuild.skippedRows > 0 && (
                      <span style={{ color: 'var(--warning)', fontSize: '0.78rem' }}>
                        {previewBuild.skippedRows} fila(s) sin plaza omitidas
                      </span>
                    )}
                  </div>

                  <div className="table-wrapper">
                    <table className="garage-table">
                      <thead>
                        <tr>
                          <th>Planta</th>
                          <th>Plaza</th>
                          <th>Propietario</th>
                          <th>Inquilino</th>
                          <th>Matrículas</th>
                        </tr>
                      </thead>
                      <tbody>
                        {previewBuild.records.slice(0, 5).map((rec) => (
                          <tr key={rec.id}>
                            <td>
                              {rec.planta ? (
                                <span className="floor-pill">{rec.planta}</span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="plaza-cell">{rec.plaza}</td>
                            <td>{rec.propietario || '—'}</td>
                            <td>{rec.inquilino || 'Sin inquilino'}</td>
                            <td>
                              <div className="plate-list">
                                {rec.matriculas.length > 0 ? (
                                  rec.matriculas.map((m) => (
                                    <LicensePlateBadge key={m} plate={m} />
                                  ))
                                ) : (
                                  <span>—</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={handleClose}>
            Cancelar
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!previewBuild || previewBuild.records.length === 0}
            onClick={handleConfirm}
          >
            Importar {previewBuild ? `${previewBuild.records.length} plazas` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
