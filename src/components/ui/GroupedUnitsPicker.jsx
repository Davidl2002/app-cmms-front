import { useEffect, useMemo, useState } from 'react';
import { Layers } from 'lucide-react';
import { MultiCombobox } from './Combobox';
import { inputClass, labelClass } from '../../utils/activos';

/** Convierte un texto como '#1, #34' o 'Coches #01 al #05, #34' en arreglo numérico [1,2,3,4,5,34]. */
export function parseUnitsFromRef(refStr, maxTotal = 500) {
  if (!refStr) return [];
  const nums = new Set();
  const rangeRegex = /#?(\d+)\s*(?:-|al|a)\s*#?(\d+)/gi;
  let rest = String(refStr);
  let match;
  while ((match = rangeRegex.exec(refStr)) !== null) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (start >= 1 && end >= start) {
      for (let i = start; i <= Math.min(end, maxTotal); i += 1) {
        nums.add(i);
      }
    }
    rest = rest.replace(match[0], ' ');
  }
  const singleRegex = /#?(\d+)/g;
  while ((match = singleRegex.exec(rest)) !== null) {
    const n = Number(match[1]);
    if (n >= 1 && n <= maxTotal) nums.add(n);
  }
  return Array.from(nums).sort((a, b) => a - b);
}

/** Formatea [1, 34] -> '#1, #34' y comprime tramos continuos de 3+ como [1,2,3,34] -> '#1-#3, #34'. */
export function formatUnitsToRef(unitNumbers) {
  const sorted = Array.from(new Set(unitNumbers.map(Number).filter((n) => n >= 1))).sort(
    (a, b) => a - b
  );
  if (sorted.length === 0) return '';

  const parts = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) {
      j += 1;
    }
    if (j - i >= 2) {
      parts.push(`#${sorted[i]}-#${sorted[j]}`);
    } else {
      for (let k = i; k <= j; k += 1) {
        parts.push(`#${sorted[k]}`);
      }
    }
    i = j + 1;
  }
  return parts.join(', ').slice(0, 50);
}

export default function GroupedUnitsPicker({
  activo,
  unidadRef,
  cantidadUnidades,
  onChange,
}) {
  const maxUnits = Number(activo?.cantidad_total || 1);
  const [selectedUnits, setSelectedUnits] = useState(() =>
    parseUnitsFromRef(unidadRef, maxUnits)
  );
  const [rangeFrom, setRangeFrom] = useState('');
  const [rangeTo, setRangeTo] = useState('');

  useEffect(() => {
    setSelectedUnits(parseUnitsFromRef(unidadRef, maxUnits));
  }, [activo?.id, maxUnits]);

  const unitOptions = useMemo(
    () =>
      Array.from({ length: maxUnits }, (_, idx) => {
        const num = idx + 1;
        return {
          value: num,
          chip: `#${num}`,
          label: `Unidad #${num}`,
          search: `${num} #${num} ${String(num).padStart(2, '0')} ${activo?.nombre || ''}`,
        };
      }),
    [maxUnits, activo?.nombre]
  );

  const applySelection = (nextNums) => {
    const cleanSorted = Array.from(
      new Set(nextNums.map(Number).filter((n) => n >= 1 && n <= maxUnits))
    ).sort((a, b) => a - b);
    setSelectedUnits(cleanSorted);
    onChange({
      unidad_ref: formatUnitsToRef(cleanSorted),
      cantidad_unidades: cleanSorted.length > 0 ? cleanSorted.length : '',
    });
  };

  const handleAddRange = () => {
    const a = Number(rangeFrom);
    const b = Number(rangeTo);
    if (!a || !b || a < 1 || b < a) return;
    const end = Math.min(b, maxUnits);
    const added = [...selectedUnits];
    for (let n = a; n <= end; n += 1) added.push(n);
    applySelection(added);
    setRangeFrom('');
    setRangeTo('');
  };

  if (!activo?.es_grupo) return null;

  return (
    <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
          <Layers className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            {activo.nombre} — Selecciona las unidades intervenidas (1 al {maxUnits})
          </span>
        </div>
        {selectedUnits.length > 0 && (
          <span className="px-2.5 py-0.5 rounded-full bg-amber-200/70 text-amber-950 text-[11px] font-extrabold">
            {selectedUnits.length} {selectedUnits.length === 1 ? 'unidad seleccionada' : 'unidades seleccionadas'}
          </span>
        )}
      </div>

      <div>
        <label className={labelClass}>
          Unidades puntuales (escribe el número, ej. 1 y 34)
        </label>
        <MultiCombobox
          options={unitOptions}
          value={selectedUnits}
          onChange={applySelection}
          placeholder={`Escribe el número de unidad (1..${maxUnits}) para seleccionar...`}
        />
      </div>

      <div className="flex flex-wrap items-end gap-2 pt-1">
        <div className="w-24">
          <label className="block text-[11px] font-bold text-amber-900 mb-1">Desde #</label>
          <input
            type="number"
            min={1}
            max={maxUnits}
            value={rangeFrom}
            onChange={(e) => setRangeFrom(e.target.value)}
            placeholder="1"
            className={`${inputClass} !min-h-9 !py-1`}
          />
        </div>
        <div className="w-24">
          <label className="block text-[11px] font-bold text-amber-900 mb-1">Hasta #</label>
          <input
            type="number"
            min={1}
            max={maxUnits}
            value={rangeTo}
            onChange={(e) => setRangeTo(e.target.value)}
            placeholder="10"
            className={`${inputClass} !min-h-9 !py-1`}
          />
        </div>
        <button
          type="button"
          onClick={handleAddRange}
          className="min-h-9 px-3 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-xs font-bold text-amber-900"
        >
          + Agregar rango
        </button>
        {selectedUnits.length > 0 && (
          <button
            type="button"
            onClick={() => applySelection([])}
            className="min-h-9 px-3 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50"
          >
            Limpiar selección
          </button>
        )}
        <div className="ml-auto text-xs text-amber-900">
          Ref: <b className="font-mono">{unidadRef || 'Todas / Sin especificar'}</b>
          {cantidadUnidades ? ` (${cantidadUnidades} u.)` : ''}
        </div>
      </div>
    </div>
  );
}
