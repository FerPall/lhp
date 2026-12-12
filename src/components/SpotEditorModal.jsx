import React, { useEffect, useState } from 'react';
import { Car, Plus, Save, X } from 'lucide-react';
import {
  canonicalPlate,
  extractPlazaAndPlanta,
  formatPlateDisplay,
  splitPlatesCell,
} from '../utils/garageParser';
import { LicensePlateBadge } from './LicensePlateBadge';

export function SpotEditorModal({ isOpen, spot, onClose, onSave }) {
  const [planta, setPlanta] = useState('');
  const [plaza, setPlaza] = useState('');
  const [propietario, setPropietario] = useState('');
  const [inquilino, setInquilino] = useState('');
  const [plateInput, setPlateInput] = useState('');
  const [matriculas, setMatriculas] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (spot) {
      setPlanta(spot.planta || '');
      setPlaza(spot.plaza || '');
      setPropietario(spot.propietario || '');
      setInquilino(spot.inquilino || '');
      setMatriculas(spot.matriculas || []);
    } else {
      setPlanta('');
      setPlaza('');
      setPropietario('');
      setInquilino('');
      setMatriculas([]);
    }
    setPlateInput('');
    setError('');
  }, [isOpen, spot]);

  if (!isOpen) return null;

  const handleAddPlate = () => {
    const newPlates = splitPlatesCell(plateInput);
    if (newPlates.length === 0) return;

    const existingCanon = new Set(matriculas.map(canonicalPlate));
    const merged = [...matriculas];
    for (const p of newPlates) {
      const c = canonicalPlate(p);
      if (c && !existingCanon.has(c)) {
        existingCanon.add(c);
        merged.push(formatPlateDisplay(p));
      }
    }
    setMatriculas(merged);
    setPlateInput('');
  };

  const handleRemovePlate = (plateToRemove) => {
    const target = canonicalPlate(plateToRemove);
    setMatriculas(matriculas.filter((p) => canonicalPlate(p) !== target));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const extracted = extractPlazaAndPlanta(plaza, planta);
    if (!extracted.plaza) {
      setError('El número de plaza es obligatorio.');
      return;
    }

    // Si quedó texto pendiente en el input de matrícula, lo incorporamos también
    let finalPlates = [...matriculas];
    if (plateInput.trim()) {
      const pending = splitPlatesCell(plateInput);
      const seen = new Set(finalPlates.map(canonicalPlate));
      for (const p of pending) {
        const c = canonicalPlate(p);
        if (c && !seen.has(c)) {
          seen.add(c);
          finalPlates.push(p);
        }
      }
    }

    onSave({
      previousId: spot?.id || null,
      planta: extracted.planta,
      plaza: extracted.plaza,
      rawPlaza: extracted.rawPlaza,
      propietario: propietario.trim(),
      inquilino: inquilino.trim(),
      matriculas: finalPlates,
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="spot-modal-title">
      <div className="modal-card compact">
        <div className="modal-header">
          <h2 id="spot-modal-title">
            <Car size={20} color="#1d4ed8" />
            {spot ? `Editar plaza ${spot.plaza}` : 'Añadir nueva plaza'}
          </h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Cerrar">
            <X size={17} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && (
              <div className="result-banner error">
                <span>{error}</span>
              </div>
            )}

            <div className="mapping-grid">
              <div className="field-group">
                <label htmlFor="spot-plaza">Número de plaza *</label>
                <input
                  id="spot-plaza"
                  type="text"
                  className="text-input mono"
                  style={{ paddingLeft: 12 }}
                  value={plaza}
                  onChange={(e) => setPlaza(e.target.value)}
                  placeholder="Ej. 0001 o A-0001"
                  required
                />
              </div>

              <div className="field-group">
                <label htmlFor="spot-planta">Planta (letra o número)</label>
                <input
                  id="spot-planta"
                  type="text"
                  className="text-input mono"
                  style={{ paddingLeft: 12 }}
                  value={planta}
                  onChange={(e) => setPlanta(e.target.value)}
                  placeholder="Ej. A, B, -1, 1"
                />
              </div>
            </div>

            <div className="field-group">
              <label htmlFor="spot-prop">Propietario</label>
              <input
                id="spot-prop"
                type="text"
                className="text-input"
                style={{ paddingLeft: 12 }}
                value={propietario}
                onChange={(e) => setPropietario(e.target.value)}
                placeholder="Nombre del propietario"
              />
            </div>

            <div className="field-group">
              <label htmlFor="spot-inq">Inquilino (opcional)</label>
              <input
                id="spot-inq"
                type="text"
                className="text-input"
                style={{ paddingLeft: 12 }}
                value={inquilino}
                onChange={(e) => setInquilino(e.target.value)}
                placeholder="Dejar vacío si no tiene inquilino"
              />
            </div>

            <div className="field-group">
              <label htmlFor="spot-plate-add">Matrículas asociadas ({matriculas.length})</label>
              <div className="input-row">
                <input
                  id="spot-plate-add"
                  type="text"
                  className="text-input mono"
                  style={{ paddingLeft: 12 }}
                  value={plateInput}
                  onChange={(e) => setPlateInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPlate();
                    }
                  }}
                  placeholder="Ej. 1234 ABC (Enter para añadir)"
                />
                <button type="button" className="btn btn-secondary" onClick={handleAddPlate}>
                  <Plus size={15} />
                  Añadir
                </button>
              </div>

              {matriculas.length > 0 && (
                <div className="plate-list" style={{ marginTop: 8 }}>
                  {matriculas.map((plate) => (
                    <div
                      key={plate}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <LicensePlateBadge plate={plate} />
                      <button
                        type="button"
                        className="btn-icon danger"
                        style={{ padding: 4 }}
                        onClick={() => handleRemovePlate(plate)}
                        aria-label={`Quitar matrícula ${plate}`}
                        title="Quitar matrícula"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              <Save size={15} />
              Guardar plaza
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
