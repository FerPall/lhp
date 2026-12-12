import React, { useState } from 'react';
import {
  AlertOctagon,
  CheckCircle2,
  Hash,
  Info,
  KeyRound,
  Search,
  User,
  Users,
  X,
} from 'lucide-react';
import { canonicalPlate } from '../utils/garageParser';
import { LicensePlateBadge } from './LicensePlateBadge';

export function PlateLookupPanel({
  plateQuery,
  onPlateQueryChange,
  plateLookup,
  onVerifyPlate,
  plazaQuery,
  onPlazaQueryChange,
  personQuery,
  onPersonQueryChange,
  tenantFilter,
  onTenantFilterChange,
  filteredRecords,
  selectedPlanta,
  onJumpToPlanta,
  onCopyPlate,
}) {
  const [strictSubmitted, setStrictSubmitted] = useState(false);

  const handlePlateInputChange = (e) => {
    setStrictSubmitted(false);
    onPlateQueryChange(e.target.value);
  };

  const handlePlateSubmit = (e) => {
    e.preventDefault();
    setStrictSubmitted(true);
    onVerifyPlate?.();
  };

  const handleClearPlate = () => {
    setStrictSubmitted(false);
    onPlateQueryChange('');
  };

  // Mostrar error estricto si se pulsó Comprobar/Enter sin coincidencia exacta,
  // o en vivo cuando no existe ni siquiera coincidencia parcial.
  const effectiveLookup =
    strictSubmitted && plateLookup.status === 'partial'
      ? {
          ...plateLookup,
          status: 'error',
          errorMessage: `Matrícula equivocada: «${plateLookup.query}» no coincide exactamente con ninguna plaza asociada.`,
        }
      : plateLookup;

  const normPlateQuery = canonicalPlate(plateQuery);
  const showPlazaQuickSummary = plazaQuery.trim() !== '';

  return (
    <section className="panel" aria-label="Buscador de matrículas y plazas">
      <div className="panel-header">
        <h2 className="panel-title">
          <Search size={18} color="#1d4ed8" />
          Control de Matrículas y Plazas
        </h2>
        {(plateQuery || plazaQuery || personQuery || tenantFilter !== 'all') && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setStrictSubmitted(false);
              onPlateQueryChange('');
              onPlazaQueryChange('');
              onPersonQueryChange('');
              onTenantFilterChange('all');
            }}
          >
            <X size={15} />
            Limpiar filtros
          </button>
        )}
      </div>

      <div className="lookup-grid">
        {/* Columna 1: Buscar por Matrícula -> Devuelve Plaza */}
        <div className="lookup-box">
          <div className="lookup-label">
            <span>Buscar por matrícula</span>
            <span className="lookup-hint">Devuelve la plaza o avisa si es errónea</span>
          </div>

          <form className="input-row" onSubmit={handlePlateSubmit}>
            <div className="input-wrap">
              <Search size={16} className="input-icon" />
              <input
                type="text"
                className="text-input mono"
                value={plateQuery}
                onChange={handlePlateInputChange}
                placeholder="Ej. 1234 ABC"
                aria-label="Buscar por matrícula"
              />
              {plateQuery && (
                <button
                  type="button"
                  className="clear-btn"
                  onClick={handleClearPlate}
                  aria-label="Limpiar matrícula"
                >
                  <X size={14} />
                </button>
              )}
            </div>
            <button type="submit" className="btn btn-primary">
              Comprobar
            </button>
          </form>

          {effectiveLookup.status === 'found' && (
            <div className="result-banner success" role="status">
              <div className="result-header">
                <div className="result-title-group">
                  <CheckCircle2 size={18} />
                  <span>Matrícula verificada · Plaza localizada</span>
                </div>
              </div>

              {effectiveLookup.exactMatches.map(({ record, matchedPlate }) => {
                const isHiddenByFloor =
                  selectedPlanta !== 'ALL' &&
                  ((selectedPlanta === 'NONE' && Boolean(record.planta)) ||
                    (selectedPlanta !== 'NONE' &&
                      String(record.planta).toUpperCase() !== String(selectedPlanta).toUpperCase()));

                return (
                  <div key={record.id} className="result-spot-card">
                    <div className="result-spot-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span className="spot-pill-lg">Plaza {record.plaza}</span>
                        {record.planta && (
                          <span className="floor-pill">Planta {record.planta}</span>
                        )}
                      </div>

                      {isHiddenByFloor && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                          onClick={() => onJumpToPlanta(record.planta || 'NONE')}
                        >
                          Mostrar Planta {record.planta || 'Sin planta'}
                        </button>
                      )}
                    </div>

                    <div className="result-details">
                      <span className="meta-line">
                        <User size={14} />
                        Propietario: <strong>{record.propietario || 'No indicado'}</strong>
                      </span>
                      <span className="meta-line">
                        <KeyRound size={14} />
                        Inquilino:{' '}
                        <strong>{record.inquilino || 'Sin inquilino (uso propietario)'}</strong>
                      </span>
                    </div>

                    <div>
                      <div
                        style={{
                          fontSize: '0.76rem',
                          fontWeight: 700,
                          color: 'var(--text-secondary)',
                          marginBottom: 6,
                        }}
                      >
                        Matrículas asociadas a esta plaza ({record.matriculas.length}):
                      </div>
                      <div className="plate-list">
                        {record.matriculas.map((plate) => (
                          <LicensePlateBadge
                            key={plate}
                            plate={plate}
                            highlighted={canonicalPlate(plate) === canonicalPlate(matchedPlate)}
                            onSelect={onCopyPlate}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {effectiveLookup.status === 'partial' && (
            <div className="result-banner info" role="status">
              <div className="result-title-group">
                <Info size={17} />
                <span>
                  {effectiveLookup.partialMatches.length} coincidencia
                  {effectiveLookup.partialMatches.length === 1 ? '' : 's'} parcial
                  {effectiveLookup.partialMatches.length === 1 ? '' : 'es'} — pulsa Comprobar para
                  validar exacta
                </span>
              </div>
              <div className="plate-list">
                {effectiveLookup.partialMatches.slice(0, 6).map(({ record, matchedPlate }) => (
                  <button
                    key={`${record.id}-${matchedPlate}`}
                    type="button"
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                    onClick={() => {
                      setStrictSubmitted(true);
                      onPlateQueryChange(matchedPlate);
                    }}
                  >
                    {matchedPlate} → Plaza {record.plaza}
                    {record.planta ? ` (${record.planta})` : ''}
                  </button>
                ))}
              </div>
            </div>
          )}

          {effectiveLookup.status === 'error' && (
            <div className="result-banner error" role="alert">
              <div className="result-title-group">
                <AlertOctagon size={18} />
                <span>Matrícula equivocada</span>
              </div>
              <div style={{ fontSize: '0.88rem' }}>{effectiveLookup.errorMessage}</div>

              {effectiveLookup.partialMatches.length > 0 && (
                <div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, marginBottom: 6 }}>
                    ¿Quizás buscabas alguna de estas matrículas registradas?
                  </div>
                  <div className="plate-list">
                    {effectiveLookup.partialMatches.slice(0, 5).map(({ record, matchedPlate }) => (
                      <button
                        key={`${record.id}-${matchedPlate}`}
                        type="button"
                        className="btn btn-secondary"
                        style={{ padding: '4px 10px', fontSize: '0.78rem' }}
                        onClick={() => {
                          setStrictSubmitted(true);
                          onPlateQueryChange(matchedPlate);
                        }}
                      >
                        {matchedPlate} (Plaza {record.plaza}
                        {record.planta ? ` · Planta ${record.planta}` : ''})
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Columna 2: Filtrar por Número de Plaza & Propietario/Inquilino */}
        <div className="lookup-box">
          <div className="lookup-label">
            <span>Filtrar por número de plaza y titulares</span>
            <span className="lookup-hint">Muestra todas las matrículas de la plaza</span>
          </div>

          <div className="filter-controls-row">
            <div className="input-wrap">
              <Hash size={16} className="input-icon" />
              <input
                type="text"
                className="text-input mono"
                value={plazaQuery}
                onChange={(e) => onPlazaQueryChange(e.target.value)}
                placeholder="N.º de plaza (ej. 0001, 1, A-0001)"
                aria-label="Filtrar por número de plaza"
              />
              {plazaQuery && (
                <button
                  type="button"
                  className="clear-btn"
                  onClick={() => onPlazaQueryChange('')}
                  aria-label="Limpiar número de plaza"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="segmented" role="group" aria-label="Filtrar por ocupación">
              <button
                type="button"
                className={`segmented-btn${tenantFilter === 'all' ? ' active' : ''}`}
                onClick={() => onTenantFilterChange('all')}
              >
                Todas
              </button>
              <button
                type="button"
                className={`segmented-btn${tenantFilter === 'with_tenant' ? ' active' : ''}`}
                onClick={() => onTenantFilterChange('with_tenant')}
              >
                Con inquilino
              </button>
              <button
                type="button"
                className={`segmented-btn${tenantFilter === 'owner_only' ? ' active' : ''}`}
                onClick={() => onTenantFilterChange('owner_only')}
              >
                Sin inquilino
              </button>
            </div>
          </div>

          <div className="input-wrap">
            <Users size={16} className="input-icon" />
            <input
              type="text"
              className="text-input"
              value={personQuery}
              onChange={(e) => onPersonQueryChange(e.target.value)}
              placeholder="Filtrar por propietario o inquilino..."
              aria-label="Filtrar por propietario o inquilino"
            />
            {personQuery && (
              <button
                type="button"
                className="clear-btn"
                onClick={() => onPersonQueryChange('')}
                aria-label="Limpiar propietario o inquilino"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {showPlazaQuickSummary && (
            <>
              {filteredRecords.length === 0 ? (
                <div className="result-banner warning" role="status">
                  <div className="result-title-group">
                    <AlertOctagon size={17} />
                    <span>
                      No se encontró la plaza «{plazaQuery.trim()}»
                      {selectedPlanta !== 'ALL' ? ` en Planta ${selectedPlanta}` : ''}.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="result-banner info" role="status">
                  <div className="result-title-group">
                    <CheckCircle2 size={17} />
                    <span>
                      {filteredRecords.length === 1
                        ? `Plaza ${filteredRecords[0].plaza} encontrada`
                        : `${filteredRecords.length} plazas coinciden con «${plazaQuery.trim()}»`}
                    </span>
                  </div>
                  {filteredRecords.slice(0, 2).map((rec) => (
                    <div key={rec.id} className="result-spot-card" style={{ borderColor: '#bfdbfe' }}>
                      <div className="result-spot-top">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="spot-pill-lg">Plaza {rec.plaza}</span>
                          {rec.planta && <span className="floor-pill">Planta {rec.planta}</span>}
                        </div>
                        <span style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                          {rec.matriculas.length} matrícula{rec.matriculas.length === 1 ? '' : 's'}
                        </span>
                      </div>
                      <div className="result-details">
                        <span>
                          Propietario: <strong>{rec.propietario || 'No indicado'}</strong>
                        </span>
                        <span>
                          Inquilino: <strong>{rec.inquilino || 'Sin inquilino'}</strong>
                        </span>
                      </div>
                      <div className="plate-list">
                        {rec.matriculas.length > 0 ? (
                          rec.matriculas.map((plate) => (
                            <LicensePlateBadge
                              key={plate}
                              plate={plate}
                              highlighted={
                                Boolean(normPlateQuery) &&
                                canonicalPlate(plate) === normPlateQuery
                              }
                              onSelect={onCopyPlate}
                            />
                          ))
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            Sin matrículas registradas
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
