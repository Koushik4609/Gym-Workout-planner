import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Scale, Camera, Upload, BrainCircuit, Plus, Trash2, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { getLocalDateKey } from '../services/IntelligenceEngine';

function compressImageToDataUrl(file, maxW = 720, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Progress() {
  const { currentUser } = useAuth();
  const { weightLogs, addProgressRecord } = useData();
  const photoStorageKey = `fitlife-progress-photos-${currentUser?.uid || 'guest'}`;

  const [photos, setPhotos] = useState(() => {
    try {
      const raw = localStorage.getItem(photoStorageKey);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [previewPhoto, setPreviewPhoto] = useState(null);
  const [weightInput, setWeightInput] = useState('');
  const [savingWeight, setSavingWeight] = useState(false);
  const [feedback, setFeedback] = useState('');

  const persistPhotos = (nextPhotos) => {
    try {
      localStorage.setItem(photoStorageKey, JSON.stringify(nextPhotos));
      return true;
    } catch {
      setFeedback('Photo gallery storage limit reached. Delete older photos to free space.');
      return false;
    }
  };

  useEffect(() => {
    if (!previewPhoto) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setPreviewPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewPhoto]);

  const sortedLogs = useMemo(() => {
    return [...(weightLogs || [])]
      .filter(l => Number.isFinite(Number(l.weight)))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }, [weightLogs]);

  const projectionData = useMemo(() => {
    if (sortedLogs.length < 2) {
      return sortedLogs.map(l => ({ date: getLocalDateKey(l.date) || l.date, actual: Number(l.weight), projected: null }));
    }

    const n = sortedLogs.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    const startDate = new Date(sortedLogs[0].date).getTime();

    const processed = sortedLogs.map((log) => {
      const x = (new Date(log.date).getTime() - startDate) / (1000 * 60 * 60 * 24);
      const y = Number(log.weight);
      sumX += x; sumY += y; sumXY += x * y; sumXX += x * x;
      return { date: getLocalDateKey(log.date) || log.date, actual: y, projected: null };
    });

    const denom = n * sumXX - sumX * sumX;
    const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    const lastDate = new Date(sortedLogs[sortedLogs.length - 1].date);

    const projection = [];
    for (let i = 1; i <= 3; i++) {
      const futureDate = new Date(lastDate);
      futureDate.setMonth(futureDate.getMonth() + i);
      const daysSinceStart = (futureDate.getTime() - startDate) / (1000 * 60 * 60 * 24);
      projection.push({
        date: getLocalDateKey(futureDate),
        actual: null,
        projected: parseFloat((intercept + slope * daysSinceStart).toFixed(1))
      });
    }

    processed[processed.length - 1].projected = processed[processed.length - 1].actual;
    return [...processed, ...projection];
  }, [sortedLogs]);

  async function handleLogWeight(e) {
    e.preventDefault();
    const val = parseFloat(weightInput);
    if (!Number.isFinite(val) || val < 20 || val > 350) {
      setFeedback('Enter a valid weight between 20 and 350 kg.');
      return;
    }
    setSavingWeight(true);
    setFeedback('');
    try {
      await addProgressRecord({
        type: 'weight',
        weight: val,
        date: new Date().toISOString()
      });
      setWeightInput('');
    } catch {
      setFeedback('Could not save weight entry.');
    } finally {
      setSavingWeight(false);
    }
  }

  async function handlePhotoUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const next = [{ id: Date.now().toString(), url: dataUrl, date: new Date().toLocaleDateString() }, ...photos];
      setPhotos(next);
      if (persistPhotos(next)) setFeedback('');
    } catch {
      setFeedback('Failed to process selected image.');
    }
  }

  function handleDeletePhoto(photoId) {
    const next = photos.filter(p => p.id !== photoId);
    setPhotos(next);
    persistPhotos(next);
    if (previewPhoto?.id === photoId) setPreviewPhoto(null);
  }

  const latestLog = sortedLogs.length > 0 ? sortedLogs[sortedLogs.length - 1] : null;
  const latestWeight = latestLog ? latestLog.weight : '--';
  const latestDateKey = latestLog ? getLocalDateKey(latestLog.date) : null;
  const projectedWeight = projectionData.length >= 2 && projectionData[projectionData.length - 1].projected != null
    ? projectionData[projectionData.length - 1].projected
    : '--';

  return (
    <div className="animate-fadeIn page-transition" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* ── Header ── */}
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-2xl)', margin: 0 }}>Transformation Tracker</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 4 }}>Track changes &amp; see AI projections</p>
      </div>

      {/* ── Quick Weight Log ── */}
      <form onSubmit={handleLogWeight} className="card glass-premium" style={{ padding: 'var(--space-4)', display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <input
          type="number"
          step="0.1"
          min="20"
          max="350"
          className="input"
          placeholder="Log today's weight (kg)..."
          value={weightInput}
          onChange={e => setWeightInput(e.target.value)}
          style={{ flex: 1, minWidth: 180 }}
        />
        <button type="submit" className="btn btn-primary" disabled={savingWeight}>
          <Plus size={16} /> {savingWeight ? 'Saving...' : 'Log Weight'}
        </button>
      </form>

      {feedback && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
          {feedback}
        </div>
      )}

      {/* ── Current / Projected Weight — 2-col mini stats ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
        <div className="card glass-premium" style={{ padding: 'var(--space-4)', textAlign: 'center' }}>
          <Scale size={20} color="var(--brand-primary)" style={{ marginBottom: 6 }} />
          <div style={{ fontSize: 'var(--text-3xl)', fontWeight: 800, fontFamily: 'var(--font-display)' }}>{latestWeight}</div>
          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1 }}>Current kg</div>
        </div>
        <div className="card glass-premium" style={{ padding: 'var(--space-4)', textAlign: 'center' }}>
          <BrainCircuit size={20} color="var(--brand-warning)" style={{ marginBottom: 6 }} />
          <div style={{ fontSize: 'var(--text-3xl)', fontWeight: 800, fontFamily: 'var(--font-display)', color: 'var(--brand-warning)' }}>{projectedWeight}</div>
          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1 }}>90-Day kg</div>
        </div>
      </div>

      {/* ── AI Weight Projection Chart ── */}
      <div className="card glass-premium" style={{ padding: 'var(--space-4)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 'var(--space-2)', fontSize: 14, fontWeight: 700 }}>
          <BrainCircuit size={16} color="var(--brand-primary)" /> Weight Projection
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginBottom: 'var(--space-4)', lineHeight: 1.5 }}>
          {sortedLogs.length < 2 ? 'Log at least 2 weight entries to compute a 90-day trend projection.' : 'Based on your logged data, projected 3 months into the future.'}
        </p>

        <div style={{ height: 240, width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={projectionData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="colorActual" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--brand-primary)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="var(--brand-primary)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorProjected" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-primary)" />
              <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
              <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: 'var(--text-tertiary)' }} axisLine={false} tickLine={false} width={35} />
              <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="actual" stroke="var(--brand-primary)" strokeWidth={2} fillOpacity={1} fill="url(#colorActual)" name="Actual" />
              <Area type="monotone" dataKey="projected" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 5" fillOpacity={1} fill="url(#colorProjected)" name="Projected" />
              {latestDateKey && (
                <ReferenceLine x={latestDateKey} stroke="var(--text-tertiary)" strokeDasharray="3 3" label={{ position: 'top', value: 'Latest', fill: 'var(--text-tertiary)', fontSize: 10 }} />
              )}
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ── Physique Gallery ── */}
      <div className="card glass-premium" style={{ padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)' }}>
          <h3 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 700, margin: 0 }}>
            <Camera size={16} color="var(--brand-primary)" /> Physique Gallery
          </h3>
          <label className="btn btn-primary btn-sm" style={{ cursor: 'pointer' }}>
            <Upload size={14} /> Upload
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload} />
          </label>
        </div>

        {photos.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 'var(--space-6)', background: 'var(--bg-secondary)', borderRadius: 'var(--radius-lg)' }}>
            <Camera size={40} color="var(--text-tertiary)" style={{ margin: '0 auto var(--space-3)' }} />
            <h4 style={{ margin: '0 0 var(--space-2)', fontSize: 14 }}>No Progress Photos Yet</h4>
            <p style={{ color: 'var(--text-tertiary)', margin: 0, fontSize: 12 }}>Upload photos periodically to track your visual transformation.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 'var(--space-3)' }}>
            {photos.map((photo) => (
              <div key={photo.id} style={{ position: 'relative', borderRadius: 'var(--radius-md)', overflow: 'hidden', aspectRatio: '3/4', border: '1px solid var(--border-primary)' }}>
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(photo)}
                  aria-label={`View progress photo from ${photo.date}`}
                  style={{ padding: 0, border: 'none', width: '100%', height: '100%', background: 'none', cursor: 'pointer', display: 'block' }}
                >
                  <img src={photo.url} alt={`Progress on ${photo.date}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
                <button
                  type="button"
                  aria-label={`Delete photo from ${photo.date}`}
                  onClick={() => handleDeletePhoto(photo.id)}
                  style={{
                    position: 'absolute', top: 8, right: 8, width: 28, height: 28, borderRadius: '50%',
                    background: 'rgba(0,0,0,0.7)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)',
                    display: 'grid', placeItems: 'center', cursor: 'pointer'
                  }}
                >
                  <Trash2 size={13} />
                </button>
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '6px 8px', background: 'rgba(0,0,0,0.65)', color: 'white', fontSize: 10, fontWeight: 600 }}>
                  {photo.date}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {previewPhoto && createPortal(
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="Progress photo preview" onClick={() => setPreviewPhoto(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ padding: 16, maxWidth: 460 }}>
            <div className="modal-header" style={{ marginBottom: 12 }}>
              <h2>{previewPhoto.date}</h2>
              <button type="button" className="modal-close" aria-label="Close preview" onClick={() => setPreviewPhoto(null)}><X size={18} /></button>
            </div>
            <img src={previewPhoto.url} alt={`Progress on ${previewPhoto.date}`} style={{ width: '100%', borderRadius: 12, maxHeight: '70vh', objectFit: 'contain' }} />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
