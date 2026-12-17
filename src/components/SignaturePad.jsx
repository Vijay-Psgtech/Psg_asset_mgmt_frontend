import { useRef, useState } from 'react';

export default function SignaturePad({ onSubmit, onCancel, terms = '' }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);
  const point = (event) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * (canvas.width / rect.width), y: (event.clientY - rect.top) * (canvas.height / rect.height) };
  };
  const start = (event) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    drawing.current = true;
    const ctx = canvasRef.current.getContext('2d');
    const p = point(event);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#102a43';
  };
  const move = (event) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current.getContext('2d');
    const p = point(event); ctx.lineTo(p.x, p.y); ctx.stroke(); setHasInk(true);
  };
  const clear = () => { const canvas = canvasRef.current; canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height); setHasInk(false); };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="signature-title">
    <section className="w-full max-w-xl space-y-4 rounded-2xl bg-white p-5 shadow-xl">
      <div><h2 id="signature-title" className="text-lg font-semibold text-ink">Sign to accept this asset</h2><p className="mt-1 text-sm text-muted">Review the checkout terms, then draw your signature below.</p></div>
      <div className="max-h-48 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-slate-50 p-3 text-sm text-ink">{terms || 'I acknowledge receipt of this asset and agree to follow the organization’s acceptable use and care policies.'}</div>
      <canvas ref={canvasRef} width={800} height={240} className="w-full touch-none rounded-lg border border-slate-300 bg-white" onPointerDown={start} onPointerMove={move} onPointerUp={() => { drawing.current = false; }} onPointerCancel={() => { drawing.current = false; }} aria-label="Signature drawing area" />
      <div className="flex justify-between gap-3"><button type="button" className="btn-outline" onClick={clear}>Clear signature</button><div className="flex gap-2"><button type="button" className="btn-outline" onClick={onCancel}>Cancel</button><button type="button" className="btn-primary" disabled={!hasInk} onClick={() => onSubmit(canvasRef.current.toDataURL('image/png'))}>Accept and sign</button></div></div>
    </section>
  </div>;
}
