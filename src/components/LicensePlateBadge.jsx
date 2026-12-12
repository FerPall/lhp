import React from 'react';

export function LicensePlateBadge({ plate, highlighted = false, onSelect }) {
  return (
    <button
      type="button"
      className={`plate-chip${highlighted ? ' highlighted' : ''}`}
      onClick={() => onSelect?.(plate)}
      title={`Matrícula ${plate} (clic para copiar)`}
    >
      <span className="plate-eu-strip" aria-hidden="true">
        E
      </span>
      <span className="plate-number">{plate}</span>
    </button>
  );
}
