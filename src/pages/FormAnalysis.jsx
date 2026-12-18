import { useEffect, useRef, useState } from 'react';
import { Upload, AlertCircle, CheckCircle, RefreshCw, BarChart2, ShieldAlert, Sparkles } from 'lucide-react';
import { analyzeFormAI } from '../services/aiService';

export default function FormAnalysis() {
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [exerciseType, setExerciseType] = useState('squat');
  const [analyzing, setAnalyzing] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [analysisResult, setAnalysisResult] = useState(null);
  const [scanProgress, setScanProgress] = useState(0);

  const fileInputRef = useRef(null);
  const videoRef = useRef(null);
  const intervalRef = useRef(null);
  const objectUrlRef = useRef('');

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, []);

  function loadLocalVideo(file) {
    if (!file || !file.type.startsWith('video/')) {
      setErrorMsg('Please select a valid video file (MP4, MOV, WebM).');
      return;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    objectUrlRef.current = url;
    setErrorMsg('');
    setVideoFile(file);
    setVideoUrl(url);
    setAnalysisResult(null);
  }

  function handleSelectFile() {
    fileInputRef.current?.click();
  }

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (file) loadLocalVideo(file);
    e.target.value = '';
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) loadLocalVideo(file);
  }

  async function handleStartAnalysis() {
    if (!videoUrl || !videoFile || analyzing || loadingSample) return;
    setAnalyzing(true);
    setErrorMsg('');
    setAnalysisResult(null);
    setScanProgress(0);
    videoRef.current?.play().catch(() => {});

    intervalRef.current = setInterval(() => {
      setScanProgress(prev => prev >= 95 ? 95 : prev + 5);
    }, 350);

    try {
      const result = await analyzeFormAI(videoFile, exerciseType);
      setScanProgress(100);
      setAnalysisResult(result);
    } catch (error) {
      console.error(error);
      setErrorMsg(error?.message || 'Failed to analyze form. Please try another clip.');
    } finally {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      setAnalyzing(false);
    }
  }

  function handleReset() {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = '';
    }
    setVideoFile(null);
    setVideoUrl('');
    setAnalysisResult(null);
    setScanProgress(0);
    setErrorMsg('');
  }

  async function handleChooseSample(type) {
    setExerciseType(type);
    setErrorMsg('');
    setAnalysisResult(null);
    setLoadingSample(true);
    const sampleUrl = 'https://assets.mixkit.co/videos/preview/mixkit-man-performing-squats-with-a-barbell-in-the-gym-40505-large.mp4';
    try {
      const response = await fetch(sampleUrl);
      if (!response.ok) throw new Error('Sample video download failed.');
      const blob = await response.blob();
      const file = new File([blob], `${type}_demo_sample.mp4`, { type: 'video/mp4' });
      loadLocalVideo(file);
    } catch (error) {
      console.error('Failed to load sample video', error);
      setErrorMsg('Could not load the sample clip. Please upload a local lift video instead.');
    } finally {
      setLoadingSample(false);
    }
  }

  const flaggedIssue = analysisResult?.details?.find(d => d.status !== 'optimal');

  return (
    <div className="animate-fadeIn page-transition" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* ── Header ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-2xl)', margin: 0 }}>AI Form Analysis</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 4 }}>Scan your posture &amp; execution</p>
        </div>
        <span className="badge badge-primary" style={{ flexShrink: 0 }}>
          <Sparkles size={11} /> AI
        </span>
      </div>

      {errorMsg && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
          {errorMsg}
        </div>
      )}

      {/* ── Video Area ── */}
      {!videoUrl ? (
        <div
          role="button"
          tabIndex={0}
          className="card glass-premium"
          style={{
            border: `2px dashed ${isDragging ? 'var(--brand-primary)' : 'var(--border-secondary)'}`,
            background: isDragging ? 'var(--bg-card-hover)' : 'var(--glass-bg)',
            borderRadius: 'var(--radius-xl)',
            minHeight: 240, display: 'flex', flexDirection: 'column',
            alignItems: 'center', justifyContent: 'center', textAlign: 'center',
            cursor: 'pointer', padding: 'var(--space-6)', transition: 'border-color 0.2s, background 0.2s'
          }}
          onClick={handleSelectFile}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleSelectFile(); } }}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="video/*" style={{ display: 'none' }} />
          <div style={{
            width: 56, height: 56, background: 'var(--bg-tertiary)', color: 'var(--brand-primary)',
            borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 'var(--space-4)',
            border: '1px solid var(--border-primary)'
          }}>
            <Upload size={26} />
          </div>
          <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, marginBottom: 8 }}>Upload Lift Video</h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', lineHeight: 1.6, marginBottom: 16 }}>
            Drag and drop your squat or bench press side-profile video (MP4/MOV).
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-secondary btn-sm" disabled={loadingSample} onClick={(e) => { e.stopPropagation(); handleChooseSample('squat'); }}>
              {loadingSample ? 'Loading...' : 'Sample Squat'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" disabled={loadingSample} onClick={(e) => { e.stopPropagation(); handleChooseSample('bench'); }}>
              {loadingSample ? 'Loading...' : 'Sample Bench'}
            </button>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div className="form-scanner-container" style={{ background: '#000' }}>
            <video ref={videoRef} src={videoUrl} controls loop muted playsInline style={{ width: '100%', height: '100%', objectFit: 'contain' }} />

            {analyzing && (
              <div className="form-scanner-overlay">
                <div className="form-scanner-line" />
                <div style={{ position: 'absolute', bottom: 12, left: 12, background: 'rgba(0,0,0,0.75)', padding: '6px 12px', borderRadius: 'var(--radius-sm)', fontSize: 11, fontWeight: 700, color: '#ffffff' }}>
                  SCANNING: {scanProgress}%
                </div>
              </div>
            )}

            {analysisResult && flaggedIssue && (
              <div className="form-scanner-overlay">
                <div style={{ position: 'absolute', top: 12, right: 12, background: 'rgba(239,68,68,0.9)', padding: '5px 10px', borderRadius: 'var(--radius-sm)', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4, color: 'white' }}>
                  <AlertCircle size={12} /> {flaggedIssue.name.toUpperCase()}
                </div>
              </div>
            )}
          </div>

          <select className="input select" value={exerciseType} onChange={(e) => { setExerciseType(e.target.value); setAnalysisResult(null); }} style={{ width: '100%' }}>
            <option value="squat">Exercise: Back Squat</option>
            <option value="bench">Exercise: Bench Press</option>
          </select>

          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <button type="button" className="btn btn-primary" onClick={handleStartAnalysis} disabled={analyzing || loadingSample || !videoFile} style={{ flex: 1, minHeight: 48 }}>
              {analyzing ? <><RefreshCw className="timer-pulse" size={16} /> Analyzing...</> : 'Analyze Form'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleReset} style={{ minHeight: 48 }}>Reset</button>
          </div>
        </div>
      )}

      {/* ── Analysis Results ── */}
      {analysisResult && (
        <div className="animate-slideUp" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div className="card glass-premium" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', padding: 'var(--space-4)' }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%', background: 'var(--gradient-primary)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: 'var(--shadow-glow-sm)', flexShrink: 0
            }}>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 900, color: 'var(--brand-on-primary)' }}>
                {analysisResult.score}
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, margin: '0 0 4px 0', fontSize: 16 }}>Form Score</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', margin: 0, lineHeight: 1.4 }}>
                {analysisResult.score >= 90 ? 'Elite level mechanics.' : 'Solid foundation. Address flagged cues below.'}
              </p>
            </div>
          </div>

          <div className="card glass-premium" style={{ padding: 'var(--space-4)' }}>
            <h4 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
              <BarChart2 size={14} /> Technical Breakdown
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {(analysisResult.details || []).map((det, i) => {
                const statusColor = det.status === 'optimal'
                  ? 'var(--brand-success)'
                  : det.status === 'warning'
                    ? 'var(--brand-warning)'
                    : 'var(--brand-danger)';
                return (
                  <div key={i} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    {det.status === 'optimal' ? (
                      <CheckCircle size={15} style={{ color: statusColor, marginTop: 2, flexShrink: 0 }} />
                    ) : (
                      <ShieldAlert size={15} style={{ color: statusColor, marginTop: 2, flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700, color: det.status === 'optimal' ? 'var(--text-primary)' : statusColor }}>{det.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{det.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card glass-premium" style={{ padding: 'var(--space-4)' }}>
            <h4 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: 'var(--space-3)', fontSize: 14 }}>Coaching Cues</h4>
            <ul style={{ paddingLeft: 'var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
              {(analysisResult.tips || []).map((tip, i) => (
                <li key={i} style={{ marginBottom: 8 }}>{tip}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* ── Waiting State ── */}
      {!analysisResult && videoUrl && !analyzing && (
        <div className="card glass-premium" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
          <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, marginBottom: 8 }}>Ready to Analyze</h3>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>
            Click &ldquo;Analyze Form&rdquo; to process your lift execution.
          </p>
        </div>
      )}
    </div>
  );
}
