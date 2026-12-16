import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

const PRIVATE_FIELD = /password|token|secret|license.?key|qr.?code|file.?path|storage.?path/i;
const MAX_DETAIL_ROWS = 80;

function formatLabel(value) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatScalar(value) {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toLocaleString();
  }
  return String(value);
}

function safeObject(value) {
  if (Array.isArray(value)) return value.map(safeObject);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([key]) => !PRIVATE_FIELD.test(key) && key !== '__v')
      .map(([key, nested]) => [key, safeObject(nested)])
  );
}

function collectDetails(record, prefix = '', depth = 0) {
  return Object.entries(record || {}).flatMap(([key, value]) => {
    if (PRIVATE_FIELD.test(key) || key === '__v' || value === undefined) return [];
    const label = `${prefix}${formatLabel(key)}`;

    if (value && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      const entries = Object.entries(value);
      if (entries.length && depth < 2) {
        return collectDetails(value, `${label} / `, depth + 1);
      }
    }

    if (value === null) return [[label, '—']];
    if (Array.isArray(value)) {
      const safeValue = safeObject(value);
      const formatted = value.every((item) => item === null || ['string', 'number', 'boolean'].includes(typeof item))
        ? value.map((item) => item === null ? '—' : formatScalar(item)).join(', ')
        : JSON.stringify(safeValue, null, 2);
      return [[label, formatted || '—']];
    }
    if (value instanceof Date) return [[label, value.toLocaleString()]];
    if (typeof value === 'object') return [[label, JSON.stringify(safeObject(value), null, 2)]];
    return [[label, formatScalar(value)]];
  }).slice(0, MAX_DETAIL_ROWS);
}

export default function RecordDetailsModal({ record, title, onClose }) {
  const headingId = useId();
  const closeButton = useRef(null);
  const details = collectDetails(record);

  useEffect(() => {
    closeButton.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="card flex max-h-[min(85dvh,760px)] w-full max-w-3xl flex-col overflow-hidden shadow-2xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="dashboard-eyebrow">Record details</p>
            <h2 id={headingId} className="mt-1 truncate text-lg font-semibold text-ink">
              {title || 'Details'}
            </h2>
          </div>
          <button ref={closeButton} type="button" onClick={onClose} className="btn-outline shrink-0 px-3 py-1.5 text-xs">
            Close
          </button>
        </header>
        <div className="overflow-y-auto p-5">
          {details.length ? (
            <dl className="grid gap-3 sm:grid-cols-2">
              {details.map(([label, value]) => (
                <div key={label} className="min-w-0 rounded-lg border border-line bg-panel-soft p-3">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted">{label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap break-words text-sm text-ink">{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="text-sm text-muted">No additional details are available for this record.</p>
          )}
        </div>
      </section>
    </div>,
    document.body
  );
}
