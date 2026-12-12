import React from 'react';
import { Layers, Sparkles } from 'lucide-react';

export function FloorFilterBar({
  floorAnalysis,
  selectedPlanta,
  onSelectPlanta,
  totalCount,
}) {
  const { mode, label, floors, countsByFloor, unflooredCount } = floorAnalysis;

  const formatFloorPill = (floor) => {
    if (mode === 'letters') return `Planta ${floor}`;
    if (mode === 'numbers') return `Planta ${floor}`;
    return `Planta ${floor}`;
  };

  return (
    <section className="panel floor-bar" aria-label="Filtrado automático por plantas">
      <div className="floor-bar-top">
        <div className="panel-title">
          <Layers size={18} color="#1d4ed8" />
          <span>Plantas del garaje</span>
        </div>
        <span className="mode-badge" title="Se adapta automáticamente según los datos importados">
          <Sparkles size={14} />
          {label}
        </span>
      </div>

      {floors.length === 0 ? (
        <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
          No hay plantas diferenciadas en los datos actuales (todas las plazas se muestran juntas).
        </div>
      ) : (
        <div className="floor-pills">
          <button
            type="button"
            className={`floor-btn${selectedPlanta === 'ALL' ? ' active' : ''}`}
            onClick={() => onSelectPlanta('ALL')}
          >
            <span>Todas</span>
            <span className="floor-count">{totalCount}</span>
          </button>

          {floors.map((floor) => (
            <button
              key={floor}
              type="button"
              className={`floor-btn${selectedPlanta === floor ? ' active' : ''}`}
              onClick={() => onSelectPlanta(floor)}
            >
              <span>{formatFloorPill(floor)}</span>
              <span className="floor-count">{countsByFloor[floor]}</span>
            </button>
          ))}

          {unflooredCount > 0 && (
            <button
              type="button"
              className={`floor-btn${selectedPlanta === 'NONE' ? ' active' : ''}`}
              onClick={() => onSelectPlanta('NONE')}
            >
              <span>Sin planta</span>
              <span className="floor-count">{unflooredCount}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
