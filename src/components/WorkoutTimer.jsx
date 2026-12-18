import { useState, useEffect, useRef, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Timer, Play, Pause, RotateCcw, X } from 'lucide-react';
import { useLocation } from 'react-router-dom';

const PRESETS = [
  { label: '30s', seconds: 30 },
  { label: '60s', seconds: 60 },
  { label: '90s', seconds: 90 },
  { label: '2m', seconds: 120 },
  { label: '3m', seconds: 180 },
];

export default function WorkoutTimer() {
  const [isOpen, setIsOpen] = useState(false);
  const [totalSeconds, setTotalSeconds] = useState(60);
  const [remaining, setRemaining] = useState(60);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState(60);
  const intervalRef = useRef(null);
  const completedCueRef = useRef(false);
  const location = useLocation();

  const stopTimer = useCallback(() => {
    setIsRunning(false);
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const playCompletionBeep = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = 800;
      gain.gain.value = 0.25;
      osc.start();
      osc.stop(ctx.currentTime + 0.28);
      setTimeout(() => {
        try {
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.connect(gain2);
          gain2.connect(ctx.destination);
          osc2.frequency.value = 1000;
          gain2.gain.value = 0.25;
          osc2.start();
          osc2.stop(ctx.currentTime + 0.35);
          setTimeout(() => ctx.close().catch(() => {}), 450);
        } catch {
          ctx.close().catch(() => {});
        }
      }, 330);
    } catch {
      /* audio not supported */
    }
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    intervalRef.current = setInterval(() => {
      setRemaining(prev => {
        if (prev <= 1) {
          completedCueRef.current = true;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [isRunning]);

  useEffect(() => {
    if (remaining === 0 && isRunning) {
      const id = setTimeout(() => {
        stopTimer();
        if (completedCueRef.current) {
          completedCueRef.current = false;
          playCompletionBeep();
        }
      }, 0);
      return () => clearTimeout(id);
    }
  }, [remaining, isRunning, stopTimer, playCompletionBeep]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (location.pathname === '/coach') return null;

  function selectPreset(seconds) {
    stopTimer();
    setSelectedPreset(seconds);
    setTotalSeconds(seconds);
    setRemaining(seconds);
  }

  function toggleTimer() {
    if (remaining === 0) {
      setRemaining(totalSeconds);
    }
    setIsRunning(prev => !prev);
  }

  function resetTimer() {
    stopTimer();
    setRemaining(totalSeconds);
  }

  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const progress = totalSeconds > 0 ? (remaining / totalSeconds) : 0;
  const circumference = 2 * Math.PI * 58;
  const strokeDashoffset = circumference * (1 - progress);

  return (
    <div className="timer-widget">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="timer-panel card glass"
            role="dialog"
            aria-label="Rest Timer"
            initial={{ opacity: 0, y: 14, scale: 0.94, filter: 'blur(4px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            style={{ transformOrigin: 'bottom right' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-3)' }}>
              <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 700, whiteSpace: 'nowrap' }}>Rest Timer</h3>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close rest timer"
                style={{ background: 'none', border: '1px solid transparent', borderRadius: 8, padding: 4, color: 'var(--text-tertiary)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
              >
                <X size={18} />
              </button>
            </div>

            <div className="timer-progress-ring">
              <svg width="140" height="140" viewBox="0 0 140 140">
                <defs>
                  <linearGradient id="timer-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="var(--brand-primary)" />
                    <stop offset="100%" stopColor="var(--brand-secondary)" />
                  </linearGradient>
                </defs>
                <circle className="bg" cx="70" cy="70" r="58" />
                <circle
                  className="fg"
                  cx="70" cy="70" r="58"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="timer-time-inside">
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </div>
            </div>

            <div className="timer-controls" style={{ marginTop: 'var(--space-4)' }}>
              <button type="button" className="btn btn-secondary btn-icon" onClick={resetTimer} title="Reset" aria-label="Reset timer">
                <RotateCcw size={16} />
              </button>
              <button type="button" className="btn btn-primary" onClick={toggleTimer} style={{ minWidth: 108 }}>
                {isRunning ? <><Pause size={16} /> Pause</> : <><Play size={16} /> {remaining === 0 ? 'Restart' : 'Start'}</>}
              </button>
            </div>

            <div className="timer-presets">
              {PRESETS.map(p => (
                <button
                  key={p.seconds}
                  type="button"
                  className={`timer-preset ${selectedPreset === p.seconds ? 'active' : ''}`}
                  onClick={() => selectPreset(p.seconds)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        type="button"
        className={`timer-fab ${isRunning ? 'timer-pulse' : ''}`}
        whileHover={{ scale: 1.09 }}
        whileTap={{ scale: 0.92 }}
        onClick={() => setIsOpen(prev => !prev)}
        title="Rest Timer"
        aria-label="Toggle rest timer"
        aria-expanded={isOpen}
      >
        <Timer size={24} />
      </motion.button>
    </div>
  );
}
