import React from 'react';
import {
  Car,
  Edit3,
  KeyRound,
  LayoutGrid,
  List,
  Plus,
  Trash2,
  User,
} from 'lucide-react';
import { canonicalPlate } from '../utils/garageParser';
import { LicensePlateBadge } from './LicensePlateBadge';

export function GarageRecordsView({
  records,
  totalRecords,
  viewMode,
  onViewModeChange,
  plateQuery,
  onCopyPlate,
  onEditSpot,
  onDeleteSpot,
  onAddSpot,
  onOpenImport,
}) {
  const normPlateQuery = canonicalPlate(plateQuery);

  const isPlateMatched = (plate) => {
    if (!normPlateQuery) return false;
    return canonicalPlate(plate) === normPlateQuery;
  };

  return (
    <section className="panel" aria-label="Listado de plazas del garaje">
      <div className="panel-header">
        <div className="panel-title">
          <Car size={18} color="#1d4ed8" />
          <span>
            Plazas registradas ({records.length}
            {records.length !== totalRecords ? ` de ${totalRecords}` : ''})
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented" role="group" aria-label="Modo de visualización">
            <button
              type="button"
              className={`segmented-btn${viewMode === 'table' ? ' active' : ''}`}
              onClick={() => onViewModeChange('table')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <List size={14} /> Tabla
              </span>
            </button>
            <button
              type="button"
              className={`segmented-btn${viewMode === 'cards' ? ' active' : ''}`}
              onClick={() => onViewModeChange('cards')}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <LayoutGrid size={14} /> Tarjetas
              </span>
            </button>
          </div>

          <button type="button" className="btn btn-secondary" onClick={onAddSpot}>
            <Plus size={15} />
            Añadir plaza
          </button>
        </div>
      </div>

      {totalRecords === 0 ? (
        <div className="empty-state">
          <Car size={38} color="#94a3b8" />
          <h3>No hay plazas cargadas todavía</h3>
          <p>
            Importa tu archivo CSV con las columnas de propietario, inquilino (si tiene), número de
            plaza, planta y matrículas, o añade una plaza manualmente. Todo se guarda en local.
          </p>
          <button type="button" className="btn btn-primary" onClick={onOpenImport}>
            Importar archivo CSV
          </button>
        </div>
      ) : records.length === 0 ? (
        <div className="empty-state">
          <h3>Sin resultados para los filtros actuales</h3>
          <p>
            No hay ninguna plaza que coincida con los criterios de planta, número de plaza,
            matrícula o propietario/inquilino seleccionados.
          </p>
        </div>
      ) : viewMode === 'table' ? (
        <div className="table-wrapper">
          <table className="garage-table">
            <thead>
              <tr>
                <th>Planta</th>
                <th>N.º Plaza</th>
                <th>Propietario</th>
                <th>Inquilino</th>
                <th>Matrículas asociadas</th>
                <th style={{ width: 96, textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {records.map((rec) => {
                const rowMatchesPlate =
                  Boolean(normPlateQuery) && rec.matriculas.some((p) => isPlateMatched(p));

                return (
                  <tr key={rec.id} className={rowMatchesPlate ? 'row-highlighted' : undefined}>
                    <td>
                      {rec.planta ? (
                        <span className="floor-pill">Planta {rec.planta}</span>
                      ) : (
                        <span className="owner-only-badge">Sin planta</span>
                      )}
                    </td>
                    <td className="plaza-cell">{rec.plaza}</td>
                    <td>
                      <strong>{rec.propietario || 'No indicado'}</strong>
                    </td>
                    <td>
                      {rec.inquilino ? (
                        <span className="tenant-badge">
                          <KeyRound size={12} />
                          {rec.inquilino}
                        </span>
                      ) : (
                        <span className="owner-only-badge">Sin inquilino</span>
                      )}
                    </td>
                    <td>
                      {rec.matriculas.length > 0 ? (
                        <div className="plate-list">
                          {rec.matriculas.map((plate) => (
                            <LicensePlateBadge
                              key={plate}
                              plate={plate}
                              highlighted={isPlateMatched(plate)}
                              onSelect={onCopyPlate}
                            />
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                          Sin matrículas
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-icon"
                          onClick={() => onEditSpot(rec)}
                          title={`Editar plaza ${rec.plaza}`}
                          aria-label={`Editar plaza ${rec.plaza}`}
                        >
                          <Edit3 size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-icon danger"
                          onClick={() => onDeleteSpot(rec)}
                          title={`Eliminar plaza ${rec.plaza}`}
                          aria-label={`Eliminar plaza ${rec.plaza}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="cards-grid">
          {records.map((rec) => {
            const rowMatchesPlate =
              Boolean(normPlateQuery) && rec.matriculas.some((p) => isPlateMatched(p));

            return (
              <article
                key={rec.id}
                className={`spot-card${rowMatchesPlate ? ' row-highlighted' : ''}`}
              >
                <div className="spot-card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="spot-pill-lg">Plaza {rec.plaza}</span>
                    {rec.planta && <span className="floor-pill">Planta {rec.planta}</span>}
                  </div>
                  <div style={{ display: 'inline-flex', gap: 6 }}>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => onEditSpot(rec)}
                      aria-label={`Editar plaza ${rec.plaza}`}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon danger"
                      onClick={() => onDeleteSpot(rec)}
                      aria-label={`Eliminar plaza ${rec.plaza}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div className="spot-card-meta">
                  <div className="meta-line">
                    <User size={15} />
                    <span>Propietario:</span>
                    <strong>{rec.propietario || 'No indicado'}</strong>
                  </div>
                  <div className="meta-line">
                    <KeyRound size={15} />
                    <span>Inquilino:</span>
                    {rec.inquilino ? (
                      <span className="tenant-badge">{rec.inquilino}</span>
                    ) : (
                      <span className="owner-only-badge">Sin inquilino</span>
                    )}
                  </div>
                </div>

                <div>
                  <div
                    style={{
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      marginBottom: 6,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                    }}
                  >
                    Matrículas ({rec.matriculas.length})
                  </div>
                  <div className="plate-list">
                    {rec.matriculas.length > 0 ? (
                      rec.matriculas.map((plate) => (
                        <LicensePlateBadge
                          key={plate}
                          plate={plate}
                          highlighted={isPlateMatched(plate)}
                          onSelect={onCopyPlate}
                        />
                      ))
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
                        Sin matrículas asociadas
                      </span>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
