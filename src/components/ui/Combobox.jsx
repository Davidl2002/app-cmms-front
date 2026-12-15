import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

const normalize = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const baseInput =
  'w-full min-h-11 px-3.5 rounded-xl border border-zinc-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#D91E1E] focus:border-[#D91E1E] disabled:bg-zinc-100 disabled:text-zinc-500';

/** Calcula posición fija del menú desplegable para evitar recortes dentro de modales con scroll. */
function useMenuPosition(open, anchorRef) {
  const [pos, setPos] = useState(null);

  const update = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 220 && rect.top > spaceBelow;
    setPos({
      left: rect.left,
      width: rect.width,
      top: openUp ? undefined : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : undefined,
      maxHeight: Math.max(140, Math.min(280, (openUp ? rect.top : spaceBelow) - 16)),
    });
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, update]);

  return pos;
}

function Menu({ pos, menuRef, children }) {
  if (!pos) return null;
  return createPortal(
    <div
      ref={menuRef}
      style={{
        position: 'fixed',
        left: pos.left,
        width: pos.width,
        top: pos.top,
        bottom: pos.bottom,
        maxHeight: pos.maxHeight,
      }}
      className="z-[70] overflow-y-auto bg-white border border-zinc-200 rounded-xl shadow-xl py-1"
    >
      {children}
    </div>,
    document.body
  );
}

function filterOptions(options, query) {
  const q = normalize(query.trim());
  if (!q) return options;
  const terms = q.split(/\s+/);
  return options.filter((o) => {
    const hay = normalize(`${o.label} ${o.search || ''}`);
    return terms.every((t) => hay.includes(t));
  });
}

/**
 * Combobox de selección única: permite elegir de la lista o escribir para filtrar coincidencias.
 * options: [{ value, label, search? }]
 */
export function Combobox({
  options,
  value,
  onChange,
  placeholder = 'Seleccionar...',
  emptyLabel = 'Sin resultados',
  clearable = true,
  disabled = false,
  className = '',
  id,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hi, setHi] = useState(0);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const inputRef = useRef(null);
  const pos = useMenuPosition(open, wrapRef);

  const selected = useMemo(
    () => options.find((o) => String(o.value) === String(value)),
    [options, value]
  );
  const filtered = useMemo(() => filterOptions(options, query), [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => setHi(0), [query, open]);

  const choose = (opt) => {
    onChange(opt ? opt.value : '');
    setOpen(false);
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHi((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[hi]) choose(filtered[hi]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <input
        id={id}
        ref={inputRef}
        type="text"
        role="combobox"
        aria-expanded={open}
        autoComplete="off"
        disabled={disabled}
        value={open ? query : selected?.label || ''}
        placeholder={open && selected ? selected.label : placeholder}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        className={`${baseInput} pr-16 truncate`}
      />
      <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
        {clearable && selected && !disabled && (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => choose(null)}
            className="p-1 rounded-md text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100"
            aria-label="Limpiar selección"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        <ChevronDown
          className={`w-4 h-4 text-zinc-400 pointer-events-none transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </div>

      {open && (
        <Menu pos={pos} menuRef={menuRef}>
          {filtered.length === 0 ? (
            <div className="px-3.5 py-3 text-xs text-zinc-500 flex items-center gap-2">
              <Search className="w-3.5 h-3.5" /> {emptyLabel}
            </div>
          ) : (
            filtered.map((o, i) => {
              const isSel = String(o.value) === String(value);
              return (
                <button
                  key={String(o.value)}
                  type="button"
                  onMouseEnter={() => setHi(i)}
                  onClick={() => choose(o)}
                  className={`w-full text-left px-3.5 py-2 text-sm flex items-center justify-between gap-2 ${
                    i === hi ? 'bg-red-50' : ''
                  } ${isSel ? 'font-bold text-[#D91E1E]' : 'text-zinc-800'}`}
                >
                  <span className="truncate">{o.label}</span>
                  {isSel && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })
          )}
        </Menu>
      )}
    </div>
  );
}

/**
 * Combobox de selección múltiple con chips y búsqueda de coincidencias.
 */
export function MultiCombobox({
  options,
  value = [],
  onChange,
  placeholder = 'Buscar y agregar...',
  emptyLabel = 'Sin resultados',
  disabled = false,
  className = '',
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [hi, setHi] = useState(0);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const pos = useMenuPosition(open, wrapRef);

  const selectedSet = useMemo(() => new Set(value.map(String)), [value]);
  const selectedOpts = useMemo(
    () => value.map((v) => options.find((o) => String(o.value) === String(v))).filter(Boolean),
    [value, options]
  );
  const filtered = useMemo(() => filterOptions(options, query), [options, query]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
      setQuery('');
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  useEffect(() => setHi(0), [query, open]);

  const toggle = (opt) => {
    const key = String(opt.value);
    if (selectedSet.has(key)) {
      onChange(value.filter((v) => String(v) !== key));
    } else {
      onChange([...value, opt.value]);
    }
    setQuery('');
  };

  const onKeyDown = (e) => {
    if (e.key === 'Backspace' && !query && value.length) {
      onChange(value.slice(0, -1));
      return;
    }
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter')) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHi((h) => Math.min(h + 1, filtered.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHi((h) => Math.max(h - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[hi]) toggle(filtered[hi]);
    } else if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
    }
  };

  return (
    <div ref={wrapRef} className={`relative ${className}`}>
      <div
        onClick={() => !disabled && setOpen(true)}
        className={`min-h-11 w-full px-2.5 py-1.5 rounded-xl border bg-white flex flex-wrap items-center gap-1.5 ${
          open ? 'ring-2 ring-[#D91E1E] border-[#D91E1E]' : 'border-zinc-300'
        } ${disabled ? 'bg-zinc-100' : 'cursor-text'}`}
      >
        {selectedOpts.map((o) => (
          <span
            key={String(o.value)}
            className="inline-flex items-center gap-1 pl-2.5 pr-1 py-0.5 rounded-full bg-red-50 text-[#b91818] border border-red-200 text-xs font-bold"
          >
            {o.chip || o.label}
            {!disabled && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(o);
                }}
                className="p-0.5 rounded-full hover:bg-red-100"
                aria-label={`Quitar ${o.label}`}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </span>
        ))}
        <input
          type="text"
          role="combobox"
          aria-expanded={open}
          autoComplete="off"
          disabled={disabled}
          value={query}
          placeholder={selectedOpts.length ? '' : placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          className="flex-1 min-w-[90px] bg-transparent text-sm py-1 focus:outline-none"
        />
        <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 ml-auto" />
      </div>

      {open && (
        <Menu pos={pos} menuRef={menuRef}>
          {filtered.length === 0 ? (
            <div className="px-3.5 py-3 text-xs text-zinc-500 flex items-center gap-2">
              <Search className="w-3.5 h-3.5" /> {emptyLabel}
            </div>
          ) : (
            filtered.map((o, i) => {
              const isSel = selectedSet.has(String(o.value));
              return (
                <button
                  key={String(o.value)}
                  type="button"
                  onMouseEnter={() => setHi(i)}
                  onClick={() => toggle(o)}
                  className={`w-full text-left px-3.5 py-2 text-sm flex items-center justify-between gap-2 ${
                    i === hi ? 'bg-red-50' : ''
                  } ${isSel ? 'font-bold text-[#D91E1E]' : 'text-zinc-800'}`}
                >
                  <span className="truncate">{o.label}</span>
                  {isSel && <Check className="w-4 h-4 shrink-0" />}
                </button>
              );
            })
          )}
        </Menu>
      )}
    </div>
  );
}

export default Combobox;
