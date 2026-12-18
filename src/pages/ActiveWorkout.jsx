import { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Dumbbell, Clock, Flame, Trophy, Check, Play, Pause, ArrowLeft, Trash2, Plus } from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { motion, AnimatePresence } from 'framer-motion';
import { exercises as exerciseDB } from '../data/exercises';
import { getLocalDateKey } from '../services/IntelligenceEngine';

function ConfettiOverlay({ active }) {
  const pieces = useMemo(() => {
    const colors = ['#ffffff', '#d4d4d8', '#f59e0b', '#30d158', '#38bdf8', '#a1a1aa'];
    return Array.from({ length: 48 }).map((_, i) => ({
      id: i,
      left: (i * 19 + 7) % 100,
      delay: ((i * 7) % 24) / 10,
      duration: 2 + ((i * 3) % 20) / 10,
      size: 6 + (i % 8),
      color: colors[i % colors.length],
      rotate: (i * 37) % 360
    }));
  }, []);

  if (!active) return null;
  return (
    <div className="confetti-container" aria-hidden="true">
      {pieces.map((p) => (
        <div
          key={p.id}
          className="confetti-piece"
          style={{
            left: `${p.left}%`,
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
            width: `${p.size}px`,
            height: `${p.size}px`,
            backgroundColor: p.color,
            transform: `rotate(${p.rotate}deg)`
          }}
        />
      ))}
      <style>{`
        .confetti-container { position: fixed; inset: 0; pointer-events: none; z-index: 9999; overflow: hidden; }
        .confetti-piece { position: absolute; top: -20px; border-radius: 2px; animation: fall linear infinite; }
        @keyframes fall { 0% { top: -20px; opacity: 1; } 100% { top: 105vh; opacity: 0; } }
      `}</style>
    </div>
  );
}

function normalizeDefaultReps(rawReps) {
  const match = String(rawReps || '10').match(/\d+/);
  return match ? match[0] : '10';
}

function getLiftPrKey(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('bench')) return 'bench';
  if (lower.includes('squat')) return 'squat';
  if (lower.includes('deadlift')) return 'deadlift';
  if (lower.includes('overhead') || lower.includes('ohp') || lower.includes('shoulder press')) return 'ohp';
  return null;
}

export default function ActiveWorkout() {
  const navigate = useNavigate();
  const location = useLocation();
  const { addWorkout, updatePr, prs, profile } = useData();
  const weightUnit = (profile?.weightUnit || 'Kg').toLowerCase();

  const [selectedDay, setSelectedDay] = useState(location.state?.day || 'My Workout');
  const [exercises, setExercises] = useState(() => {
    if (location.state?.exercises?.length > 0) {
      return location.state.exercises.map((ex, idx) => ({
        id: `ex-${idx}-${Date.now()}`,
        name: ex.name,
        sets: parseInt(ex.sets, 10) || 3,
        reps: normalizeDefaultReps(ex.reps),
        rest: parseInt(ex.rest, 10) || 60,
        target: ex.muscle || 'General',
        setsLogs: Array.from({ length: parseInt(ex.sets, 10) || 3 }).map(() => ({
          weight: '',
          reps: normalizeDefaultReps(ex.reps),
          completed: false,
          isPR: false
        }))
      }));
    }
    return [];
  });

  const [workoutDuration, setWorkoutDuration] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [restTimeLeft, setRestTimeLeft] = useState(0);
  const [isResting, setIsResting] = useState(false);
  const [showPRAlert, setShowPRAlert] = useState(false);
  const [prExerciseName, setPrExerciseName] = useState('');
  const [prConfettiActive, setPrConfettiActive] = useState(false);
  const [totalVolume, setTotalVolume] = useState(0);
  const [showSummary, setShowSummary] = useState(false);
  const [isStarted, setIsStarted] = useState(false);
  const [isAddingExercise, setIsAddingExercise] = useState(false);
  const [selectedExerciseId, setSelectedExerciseId] = useState('');
  const [inlineError, setInlineError] = useState('');

  const timerRef = useRef(null);
  const restTimerRef = useRef(null);
  const prTimeoutRef = useRef(null);

  const caloriesBurned = Math.round((workoutDuration / 60) * 8.5);

  useEffect(() => {
    if (isStarted && !isPaused && !showSummary) {
      timerRef.current = setInterval(() => {
        setWorkoutDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timerRef.current);
  }, [isStarted, isPaused, showSummary]);

  useEffect(() => {
    if (!isResting) return;
    restTimerRef.current = setInterval(() => {
      setRestTimeLeft(prev => {
        if (prev <= 1) {
          setIsResting(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(restTimerRef.current);
  }, [isResting]);

  useEffect(() => {
    return () => {
      if (prTimeoutRef.current) clearTimeout(prTimeoutRef.current);
    };
  }, []);

  function handleCompleteSet(exIndex, setIndex) {
    setInlineError('');
    const currentEx = exercises[exIndex];
    const currentSet = currentEx.setsLogs[setIndex];

    if (currentSet.completed) {
      const weightVal = parseFloat(currentSet.weight) || 0;
      const repsVal = parseInt(currentSet.reps, 10) || 0;
      setTotalVolume(prev => Math.max(0, prev - (weightVal * repsVal)));
      setExercises(prev => prev.map((ex, ei) => ei !== exIndex ? ex : {
        ...ex,
        setsLogs: ex.setsLogs.map((s, si) => si !== setIndex ? s : { ...s, completed: false, isPR: false })
      }));
      return;
    }

    const weightVal = parseFloat(currentSet.weight) || 0;
    const repsVal = parseInt(currentSet.reps, 10) || 0;
    if (weightVal <= 0 || repsVal <= 0) {
      setInlineError(`Enter a valid weight and reps for ${currentEx.name} (Set ${setIndex + 1}) before marking it done.`);
      return;
    }

    const liftKey = getLiftPrKey(currentEx.name);
    const isNewPr = Boolean(liftKey && prs && weightVal > (prs[liftKey]?.current || 0));

    if (isNewPr) {
      updatePr(liftKey, weightVal).catch(() => {});
      setPrExerciseName(currentEx.name);
      setShowPRAlert(true);
      setPrConfettiActive(true);
      if (prTimeoutRef.current) clearTimeout(prTimeoutRef.current);
      prTimeoutRef.current = setTimeout(() => {
        setShowPRAlert(false);
        setPrConfettiActive(false);
      }, 4000);
    }

    setTotalVolume(prev => prev + (weightVal * repsVal));
    setExercises(prev => prev.map((ex, ei) => ei !== exIndex ? ex : {
      ...ex,
      setsLogs: ex.setsLogs.map((s, si) => si !== setIndex ? s : { ...s, completed: true, isPR: isNewPr })
    }));

    const restSecs = parseInt(currentEx.rest, 10) || 60;
    setRestTimeLeft(restSecs);
    setIsResting(true);
  }

  function handleInputChange(exIndex, setIndex, field, value) {
    setExercises(prev => prev.map((ex, ei) => ei !== exIndex ? ex : {
      ...ex,
      setsLogs: ex.setsLogs.map((s, si) => si !== setIndex ? s : { ...s, [field]: value })
    }));
  }

  function handleAddSet(exIndex) {
    setExercises(prev => prev.map((ex, ei) => {
      if (ei !== exIndex) return ex;
      const lastSet = ex.setsLogs[ex.setsLogs.length - 1];
      return {
        ...ex,
        setsLogs: [...ex.setsLogs, { weight: lastSet?.weight || '', reps: lastSet?.reps || ex.reps || '10', completed: false, isPR: false }]
      };
    }));
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  async function handleFinishWorkout() {
    const anyCompleted = exercises.some(ex => ex.setsLogs.some(s => s.completed));
    if (!anyCompleted && !window.confirm('No sets completed. Finish anyway?')) return;

    const completedExercises = exercises
      .map(ex => ({
        name: ex.name,
        muscle: ex.target,
        setsData: ex.setsLogs
          .filter(s => s.completed)
          .map(s => ({ weight: parseFloat(s.weight) || 0, reps: parseInt(s.reps, 10) || 0, completed: true }))
      }))
      .filter(ex => ex.setsData.length > 0);

    try {
      await addWorkout({
        id: Date.now().toString(),
        date: getLocalDateKey(),
        name: selectedDay,
        durationMinutes: Math.max(1, Math.round(workoutDuration / 60)),
        caloriesBurned,
        volumeLifted: totalVolume,
        exercisesCompleted: completedExercises.length,
        exercises: completedExercises
      });
    } catch {
      /* toast / offline optimistic already handled */
    }
    setShowSummary(true);
    setIsResting(false);
  }

  function handleAddExercise() {
    if (!selectedExerciseId) return;
    const template = exerciseDB.find(e => e.name.toLowerCase() === selectedExerciseId.toLowerCase());
    if (!template) {
      setInlineError('Please select a valid exercise from the list.');
      return;
    }
    setInlineError('');
    const newEx = {
      id: `ex-${Date.now()}`,
      name: template.name,
      sets: 3,
      reps: '10',
      rest: 60,
      target: template.primaryMuscle,
      setsLogs: Array.from({ length: 3 }).map(() => ({ weight: '', reps: '10', completed: false, isPR: false }))
    };
    setExercises(prev => [...prev, newEx]);
    setIsAddingExercise(false);
    setSelectedExerciseId('');
  }

  function handleExitActive() {
    if (window.confirm('Leave active workout? Unsaved progress in this session will be lost.')) {
      navigate('/dashboard');
    }
  }

  /* ── Summary Screen ── */
  if (showSummary) {
    return (
      <motion.div className="page-transition" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)' }}>
        <ConfettiOverlay active />
        <div className="card glass-premium" style={{ width: '100%', textAlign: 'center', padding: 'var(--space-8)' }}>
          <div style={{ width: 80, height: 80, background: 'var(--gradient-primary)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto var(--space-5)' }}>
            <Trophy size={40} color="var(--brand-on-primary)" />
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', fontWeight: 900, marginBottom: 8 }}>Workout Complete!</h1>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-6)' }}>Great work staying consistent.</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
            <div style={{ background: 'var(--bg-tertiary)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
              <Clock size={22} style={{ color: 'var(--brand-secondary)', margin: '0 auto var(--space-2)' }} />
              <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800 }}>{Math.max(1, Math.round(workoutDuration / 60))}</div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Minutes</div>
            </div>
            <div style={{ background: 'var(--bg-tertiary)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
              <Flame size={22} style={{ color: 'var(--brand-danger)', margin: '0 auto var(--space-2)' }} />
              <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800 }}>{caloriesBurned}</div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Calories</div>
            </div>
            <div style={{ gridColumn: 'span 2', background: 'var(--bg-tertiary)', padding: 'var(--space-4)', borderRadius: 'var(--radius-lg)', textAlign: 'center' }}>
              <Dumbbell size={22} style={{ color: 'var(--brand-primary)', margin: '0 auto var(--space-2)' }} />
              <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800 }}>{totalVolume.toLocaleString()}</div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>{weightUnit.toUpperCase()} Volume Lifted</div>
            </div>
          </div>
          <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => navigate('/dashboard')}>
            Return to Dashboard
          </button>
        </div>
      </motion.div>
    );
  }

  /* ── Setup Screen ── */
  if (!isStarted) {
    return (
      <motion.div className="page-transition" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button type="button" className="btn btn-ghost btn-icon" aria-label="Back to dashboard" onClick={() => navigate('/dashboard')} style={{ flexShrink: 0 }}><ArrowLeft size={20} /></button>
          <div>
            <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-xl)', margin: 0 }}>Workout Setup</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 2 }}>Add exercises to begin</p>
          </div>
        </div>

        <div className="input-group">
          <label htmlFor="workout-name-input">Workout Name</label>
          <input id="workout-name-input" className="input" value={selectedDay} onChange={e => setSelectedDay(e.target.value)} placeholder="e.g. Push Day, Leg Day..." />
        </div>

        {inlineError && (
          <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
            {inlineError}
          </div>
        )}

        <div className="card glass-premium">
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-base)', fontWeight: 700, marginBottom: 12 }}>
            Exercises ({exercises.length})
          </h3>
          {exercises.length === 0 ? (
            <p style={{ color: 'var(--text-tertiary)', fontSize: 13, textAlign: 'center', padding: '16px 0' }}>
              No exercises yet. Add some below!
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
              {exercises.map((ex, idx) => (
                <div key={ex.id} style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: '12px 14px', background: 'var(--bg-secondary)',
                  borderRadius: 'var(--radius-md)', border: '1px solid var(--border-primary)'
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{ex.name}</div>
                    <div style={{ color: 'var(--text-tertiary)', fontSize: 12, marginTop: 2 }}>{ex.sets} sets · {ex.reps} reps · {ex.target}</div>
                  </div>
                  <button type="button" className="btn btn-ghost btn-icon" aria-label={`Remove ${ex.name}`} style={{ color: 'var(--brand-danger)', width: 36, height: 36 }} onClick={() => setExercises(prev => prev.filter((_, i) => i !== idx))}>
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {isAddingExercise ? (
            <div style={{ background: 'var(--bg-secondary)', padding: 12, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-primary)' }}>
              <input
                list="exercise-list"
                className="input"
                placeholder="Search and select an exercise…"
                value={selectedExerciseId}
                onChange={e => setSelectedExerciseId(e.target.value)}
                style={{ width: '100%', marginBottom: 10 }}
              />
              <datalist id="exercise-list">
                {exerciseDB.map(ex => <option key={ex.id} value={ex.name}>{ex.primaryMuscle}</option>)}
              </datalist>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleAddExercise}>Add</button>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setIsAddingExercise(false)}>Cancel</button>
              </div>
            </div>
          ) : (
            <button type="button" className="btn btn-secondary w-full" style={{ border: '1px dashed var(--border-secondary)', background: 'transparent' }} onClick={() => setIsAddingExercise(true)}>
              <Plus size={16} /> Add Exercise
            </button>
          )}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-lg w-full"
          onClick={() => setIsStarted(true)}
          disabled={exercises.length === 0}
          style={{ fontSize: 16 }}
        >
          START WORKOUT <Play size={20} style={{ marginLeft: 6 }} />
        </button>
      </motion.div>
    );
  }

  /* ── Active Workout ── */
  return (
    <motion.div className="page-transition" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', paddingBottom: 150 }}>
      <ConfettiOverlay active={prConfettiActive} />

      {/* Sticky Timer Header */}
      <div style={{
        position: 'sticky', top: 0, zIndex: 100,
        background: 'var(--glass-bg)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
        borderBottom: '1px solid var(--border-primary)',
        padding: '12px 16px',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        margin: 'calc(var(--space-4) * -1)',
        marginBottom: 0,
      }}>
        <button type="button" className="btn btn-ghost btn-icon" aria-label="Exit workout" onClick={handleExitActive} style={{ width: 36, height: 36 }}><ArrowLeft size={18} /></button>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, fontFamily: 'var(--font-mono)', color: isPaused ? 'var(--text-tertiary)' : 'var(--text-primary)' }}>
            {formatTime(workoutDuration)}
          </div>
          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1 }}>{selectedDay}</div>
        </div>
        <button type="button" className="btn btn-ghost btn-icon" aria-label={isPaused ? 'Resume workout' : 'Pause workout'} onClick={() => setIsPaused(!isPaused)} style={{ width: 36, height: 36 }}>
          {isPaused ? <Play size={18} /> : <Pause size={18} />}
        </button>
      </div>

      {/* Stats strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
        {[
          { label: 'Volume', value: `${totalVolume.toLocaleString()} ${weightUnit}`, color: 'var(--brand-primary)' },
          { label: 'Calories', value: caloriesBurned, color: 'var(--brand-danger)' },
          { label: 'Rest', value: isResting ? formatTime(restTimeLeft) : '--', color: 'var(--brand-success)' },
        ].map((stat, i) => (
          <div key={i} style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-primary)', padding: '10px 8px', borderRadius: 'var(--radius-md)', textAlign: 'center' }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: stat.color }}>{stat.value}</div>
            <div style={{ fontSize: 9, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{stat.label}</div>
          </div>
        ))}
      </div>

      {inlineError && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
          {inlineError}
        </div>
      )}

      {/* Rest Timer Banner */}
      <AnimatePresence>
        {isResting && (
          <motion.div
            initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }}
            style={{
              background: 'var(--brand-primary)', color: 'var(--brand-on-primary)', padding: '12px 16px',
              borderRadius: 'var(--radius-lg)', display: 'flex', alignItems: 'center',
              justifyContent: 'space-between', gap: 12
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Clock size={18} />
              <span style={{ fontWeight: 700, fontFamily: 'var(--font-mono)', fontSize: 18 }}>Rest: {formatTime(restTimeLeft)}</span>
            </div>
            <button
              type="button"
              onClick={() => setIsResting(false)}
              style={{ background: 'rgba(9, 10, 13, 0.14)', border: '1px solid transparent', borderRadius: 8, color: 'var(--brand-on-primary)', padding: '6px 12px', cursor: 'pointer', fontSize: 13, fontWeight: 600 }}
            >
              Skip
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PR Alert */}
      <AnimatePresence>
        {showPRAlert && (
          <motion.div
            initial={{ scale: 0.85, opacity: 0, x: '-50%', y: '-50%' }}
            animate={{ scale: 1, opacity: 1, x: '-50%', y: '-50%' }}
            exit={{ scale: 0.85, opacity: 0, x: '-50%', y: '-50%' }}
            style={{
              position: 'fixed', top: '32%', left: '50%',
              background: 'var(--bg-card)', border: '2px solid var(--brand-warning)',
              padding: 'var(--space-6)', borderRadius: 'var(--radius-xl)', zIndex: 1000,
              textAlign: 'center', width: '80%', maxWidth: 320, boxShadow: 'var(--shadow-lg)'
            }}
          >
            <Trophy size={44} color="var(--brand-warning)" style={{ margin: '0 auto var(--space-3)' }} />
            <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--brand-warning)', marginBottom: 8 }}>NEW PR!</h2>
            <p style={{ color: 'var(--text-primary)', fontSize: 14 }}>You crushed your record for <strong>{prExerciseName}</strong></p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Exercises */}
      {exercises.map((ex, exIndex) => (
        <div key={ex.id} className="card" style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-primary)', padding: 0, overflow: 'hidden' }}>
          <div style={{
            padding: '12px 16px', borderBottom: '1px solid var(--border-primary)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            background: 'var(--bg-tertiary)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Dumbbell size={16} style={{ color: 'var(--brand-primary)', flexShrink: 0 }} />
              <span style={{ fontWeight: 700, fontSize: 15 }}>{ex.name}</span>
            </div>
            <span className="badge badge-secondary" style={{ fontSize: 10 }}>{ex.target}</span>
          </div>

          <div style={{
            display: 'grid', gridTemplateColumns: '36px 1fr 1fr 44px',
            gap: 8, padding: '8px 16px',
            fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 1,
            borderBottom: '1px solid var(--border-primary)'
          }}>
            <div>Set</div>
            <div>Weight ({weightUnit})</div>
            <div>Reps</div>
            <div style={{ textAlign: 'center' }}>✓</div>
          </div>

          {ex.setsLogs.map((set, setIndex) => (
            <div
              key={setIndex}
              style={{
                display: 'grid', gridTemplateColumns: '36px 1fr 1fr 44px',
                gap: 8, padding: '8px 16px', alignItems: 'center',
                background: set.completed ? 'rgba(48, 209, 88, 0.08)' : 'transparent',
                borderBottom: '1px solid var(--border-primary)',
                transition: 'background 0.2s'
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-tertiary)', textAlign: 'center' }}>
                {setIndex + 1}
              </div>
              <input
                type="number"
                min="0"
                step="0.5"
                className="input"
                placeholder={weightUnit}
                value={set.weight}
                onChange={e => handleInputChange(exIndex, setIndex, 'weight', e.target.value)}
                disabled={set.completed}
                style={{ height: 40, minHeight: 40, textAlign: 'center', padding: '0 8px' }}
              />
              <input
                type="number"
                min="0"
                className="input"
                placeholder="reps"
                value={set.reps}
                onChange={e => handleInputChange(exIndex, setIndex, 'reps', e.target.value)}
                disabled={set.completed}
                style={{ height: 40, minHeight: 40, textAlign: 'center', padding: '0 8px' }}
              />
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  onClick={() => handleCompleteSet(exIndex, setIndex)}
                  aria-label={`Complete set ${setIndex + 1} of ${ex.name}`}
                  aria-pressed={set.completed}
                  style={{
                    width: 36, height: 36, borderRadius: 10,
                    border: `2px solid ${set.completed ? 'var(--brand-success)' : 'var(--border-secondary)'}`,
                    background: set.completed ? 'var(--brand-success)' : 'transparent',
                    color: set.completed ? '#090A0D' : 'var(--text-tertiary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    cursor: 'pointer', transition: 'all 0.2s', flexShrink: 0
                  }}
                >
                  <Check size={16} strokeWidth={3} />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => handleAddSet(exIndex)}
            style={{
              width: '100%', padding: '10px 16px', background: 'transparent', border: 'none',
              color: 'var(--text-tertiary)', fontSize: 12, fontWeight: 600, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
            }}
          >
            <Plus size={14} /> Add Set
          </button>
        </div>
      ))}

      {/* Bottom Action Bar */}
      <div className="workout-action-bar">
        <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setIsPaused(!isPaused)}>
          {isPaused ? <Play size={16} /> : <Pause size={16} />} {isPaused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" className="btn btn-primary" style={{ flex: 1 }} onClick={handleFinishWorkout}>
          <Trophy size={16} /> Finish
        </button>
      </div>
    </motion.div>
  );
}
