import { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { exercises as exerciseDB } from '../data/exercises';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import { calculateRecoveryScore } from '../services/IntelligenceEngine';
import {
  Check, X, Plus, GripVertical, Trash2,
  Play, Copy, Activity,
  Sparkles, Flame, Calendar as CalendarIcon, Coffee, Dumbbell, Search
} from 'lucide-react';
import { SpotlightCard, AnimatedNumber, RadialGauge, MagneticButton } from '../components/MotionPrimitives';
import './WeeklySchedule.css';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const TODAY = DAYS[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1];

const MUSCLE_COLORS = {
  Chest: '#f87171', Back: '#60a5fa', Lats: '#60a5fa', Shoulders: '#fbbf24',
  Biceps: '#a78bfa', Triceps: '#f472b6', Legs: '#34d399', Quads: '#34d399',
  Hamstrings: '#34d399', Glutes: '#34d399', Abs: '#a1a1aa'
};

const TEMPLATES = [
  {
    id: 'ppl',
    name: 'Push Pull Legs',
    desc: '6 day split for max hypertrophy',
    build: () => ({
      Monday: { name: 'Push Day', exercises: [{ id: 'ppl-1', name: 'Barbell Bench Press', sets: 4, reps: '8-10', muscle: 'Chest', completed: false }, { id: 'ppl-2', name: 'Overhead Press', sets: 3, reps: '8-10', muscle: 'Shoulders', completed: false }] },
      Tuesday: { name: 'Pull Day', exercises: [{ id: 'ppl-3', name: 'Pull-Ups', sets: 4, reps: '8-12', muscle: 'Back', completed: false }, { id: 'ppl-4', name: 'Barbell Rows', sets: 3, reps: '8-10', muscle: 'Back', completed: false }] },
      Wednesday: { name: 'Leg Day', exercises: [{ id: 'ppl-5', name: 'Barbell Squat', sets: 4, reps: '6-8', muscle: 'Legs', completed: false }, { id: 'ppl-6', name: 'Romanian Deadlift', sets: 3, reps: '8-10', muscle: 'Hamstrings', completed: false }] },
      Thursday: { isRest: true, exercises: [] },
      Friday: { name: 'Push Day', exercises: [{ id: 'ppl-7', name: 'Incline Dumbbell Press', sets: 4, reps: '8-12', muscle: 'Chest', completed: false }, { id: 'ppl-8', name: 'Lateral Raises', sets: 3, reps: '12-15', muscle: 'Shoulders', completed: false }] },
      Saturday: { name: 'Pull Day', exercises: [{ id: 'ppl-9', name: 'Lat Pulldown', sets: 4, reps: '10-12', muscle: 'Back', completed: false }, { id: 'ppl-10', name: 'Face Pulls', sets: 3, reps: '15', muscle: 'Shoulders', completed: false }] },
      Sunday: { name: 'Leg Day', exercises: [{ id: 'ppl-11', name: 'Leg Press', sets: 4, reps: '10-12', muscle: 'Quads', completed: false }, { id: 'ppl-12', name: 'Leg Curl', sets: 3, reps: '12', muscle: 'Hamstrings', completed: false }] }
    })
  },
  {
    id: 'arnold',
    name: 'Arnold Split',
    desc: 'Chest/Back, Shoulders/Arms, Legs',
    build: () => ({
      Monday: { name: 'Chest & Back', exercises: [{ id: 'arn-1', name: 'Barbell Bench Press', sets: 4, reps: '8-10', muscle: 'Chest', completed: false }, { id: 'arn-2', name: 'Barbell Rows', sets: 4, reps: '8-10', muscle: 'Back', completed: false }] },
      Tuesday: { name: 'Shoulders & Arms', exercises: [{ id: 'arn-3', name: 'Overhead Press', sets: 4, reps: '8-10', muscle: 'Shoulders', completed: false }, { id: 'arn-4', name: 'Barbell Curl', sets: 3, reps: '10-12', muscle: 'Biceps', completed: false }] },
      Wednesday: { name: 'Legs & Core', exercises: [{ id: 'arn-5', name: 'Barbell Squat', sets: 4, reps: '8-10', muscle: 'Legs', completed: false }, { id: 'arn-6', name: 'Hanging Leg Raises', sets: 3, reps: '15', muscle: 'Abs', completed: false }] },
      Thursday: { name: 'Chest & Back', exercises: [{ id: 'arn-7', name: 'Incline Dumbbell Press', sets: 4, reps: '10', muscle: 'Chest', completed: false }, { id: 'arn-8', name: 'Pull-Ups', sets: 4, reps: '8-12', muscle: 'Back', completed: false }] },
      Friday: { name: 'Shoulders & Arms', exercises: [{ id: 'arn-9', name: 'Lateral Raises', sets: 4, reps: '12-15', muscle: 'Shoulders', completed: false }, { id: 'arn-10', name: 'Triceps Pushdown', sets: 3, reps: '12', muscle: 'Triceps', completed: false }] },
      Saturday: { name: 'Legs', exercises: [{ id: 'arn-11', name: 'Deadlift', sets: 3, reps: '5', muscle: 'Legs', completed: false }, { id: 'arn-12', name: 'Leg Press', sets: 4, reps: '10-12', muscle: 'Quads', completed: false }] },
      Sunday: { isRest: true, exercises: [] }
    })
  },
  {
    id: 'upper-lower',
    name: 'Upper Lower',
    desc: '4 day strength & size split',
    build: () => ({
      Monday: { name: 'Upper Strength', exercises: [{ id: 'ul-1', name: 'Barbell Bench Press', sets: 4, reps: '6-8', muscle: 'Chest', completed: false }, { id: 'ul-2', name: 'Barbell Rows', sets: 4, reps: '6-8', muscle: 'Back', completed: false }] },
      Tuesday: { name: 'Lower Strength', exercises: [{ id: 'ul-3', name: 'Barbell Squat', sets: 4, reps: '6-8', muscle: 'Legs', completed: false }, { id: 'ul-4', name: 'Romanian Deadlift', sets: 3, reps: '8-10', muscle: 'Hamstrings', completed: false }] },
      Wednesday: { isRest: true, exercises: [] },
      Thursday: { name: 'Upper Hypertrophy', exercises: [{ id: 'ul-5', name: 'Overhead Press', sets: 3, reps: '10-12', muscle: 'Shoulders', completed: false }, { id: 'ul-6', name: 'Lat Pulldown', sets: 3, reps: '10-12', muscle: 'Back', completed: false }] },
      Friday: { name: 'Lower Hypertrophy', exercises: [{ id: 'ul-7', name: 'Leg Press', sets: 4, reps: '10-12', muscle: 'Quads', completed: false }, { id: 'ul-8', name: 'Leg Curl', sets: 3, reps: '12', muscle: 'Hamstrings', completed: false }] },
      Saturday: { isRest: true, exercises: [] },
      Sunday: { isRest: true, exercises: [] }
    })
  }
];

export default function WeeklySchedule() {
  const navigate = useNavigate();
  const { schedule, updateSchedule, profile, workouts, nutritionLogs, weightLogs } = useData();
  const [selectedDay, setSelectedDay] = useState(TODAY);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [dupModalOpen, setDupModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [addSets, setAddSets] = useState(3);
  const [addReps, setAddReps] = useState('10');
  const [uidSeed, setUidSeed] = useState(1);
  const [nowTs, setNowTs] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNowTs(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  const currentSchedule = useMemo(() => schedule || {}, [schedule]);

  useEffect(() => {
    if (!addModalOpen && !dupModalOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setAddModalOpen(false);
        setDupModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addModalOpen, dupModalOpen]);

  function saveSchedule(s) {
    if (updateSchedule) updateSchedule(s).catch(() => {});
  }

  function handleDragEnd(result) {
    if (!result.destination) return;
    const { source, destination } = result;
    if (source.index === destination.index) return;

    const dayData = { ...(currentSchedule[selectedDay] || { exercises: [] }) };
    const exs = [...(dayData.exercises || [])];
    const [moved] = exs.splice(source.index, 1);
    exs.splice(destination.index, 0, moved);

    saveSchedule({ ...currentSchedule, [selectedDay]: { ...dayData, exercises: exs } });
  }

  function toggleComplete(exerciseId) {
    const dayData = { ...(currentSchedule[selectedDay] || { exercises: [] }) };
    const exs = (dayData.exercises || []).map(ex =>
      ex.id === exerciseId ? { ...ex, completed: !ex.completed } : ex
    );
    saveSchedule({ ...currentSchedule, [selectedDay]: { ...dayData, exercises: exs } });
  }

  function removeExercise(exerciseId) {
    const dayData = { ...(currentSchedule[selectedDay] || { exercises: [] }) };
    const exs = (dayData.exercises || []).filter(ex => ex.id !== exerciseId);
    saveSchedule({ ...currentSchedule, [selectedDay]: { ...dayData, exercises: exs } });
  }

  function handleAddExerciseToDay(exTemplate) {
    const dayData = { ...(currentSchedule[selectedDay] || { name: `${selectedDay} Workout`, exercises: [] }) };
    const nextSeed = uidSeed;
    setUidSeed(s => s + 1);
    const newEntry = {
      id: `${exTemplate.id}-${nextSeed}`,
      name: exTemplate.name,
      sets: Number(addSets) || 3,
      reps: String(addReps || '10'),
      muscle: exTemplate.primaryMuscle || 'General',
      completed: false
    };
    saveSchedule({
      ...currentSchedule,
      [selectedDay]: {
        ...dayData,
        isRest: false,
        name: dayData.name || dayData.label || `${selectedDay} Workout`,
        exercises: [...(dayData.exercises || []), newEntry]
      }
    });
    setAddModalOpen(false);
    setSearchQuery('');
  }

  function handleDuplicateToDay(targetDay) {
    const sourceData = currentSchedule[selectedDay];
    if (!sourceData?.exercises?.length) return;
    const clonedExercises = sourceData.exercises.map((ex, idx) => ({
      ...ex,
      id: `${ex.id}-copy-${Date.now()}-${idx}`,
      completed: false
    }));
    saveSchedule({
      ...currentSchedule,
      [targetDay]: {
        name: sourceData.name || sourceData.label || `${targetDay} Workout`,
        isRest: false,
        exercises: clonedExercises
      }
    });
    setDupModalOpen(false);
    setSelectedDay(targetDay);
  }

  function applyTemplate(template) {
    if (window.confirm(`Apply "${template.name}"? This will replace your current week.`)) {
      saveSchedule(template.build());
    }
  }

  const selectedData = currentSchedule[selectedDay] || {};
  const isRest = selectedData.isRest === true;
  const dayExercises = selectedData.exercises || [];
  const targetMuscles = isRest ? [] : [...new Set(dayExercises.map(e => e.muscle))].filter(Boolean);
  const duration = isRest ? 0 : dayExercises.length * 8;
  const dayTitle = selectedData.name || selectedData.label || 'Custom Workout';

  const { score: recoveryScore, status: recoveryStatus } = useMemo(
    () => calculateRecoveryScore(profile || {}, nutritionLogs || [], weightLogs || [], workouts || []),
    [profile, nutritionLogs, weightLogs, workouts]
  );

  const muscleRecovery = useMemo(() => {
    const groups = [
      { name: 'Chest', keys: ['chest'] },
      { name: 'Back', keys: ['back', 'lats'] },
      { name: 'Legs', keys: ['legs', 'quads', 'hamstrings', 'glutes'] }
    ];
    return groups.map(g => {
      const lastHit = (workouts || []).find(w =>
        w.exercises?.some(e => g.keys.includes((e.muscle || '').toLowerCase()) || g.keys.some(k => (e.name || '').toLowerCase().includes(k)))
      );
      if (!lastHit) return { name: g.name, pct: 100 };
      const hoursAgo = (nowTs - new Date(lastHit.createdAt || lastHit.date).getTime()) / (1000 * 60 * 60);
      const pct = Math.max(30, Math.min(100, Math.round((hoursAgo / 48) * 100)));
      return { name: g.name, pct };
    });
  }, [workouts, nowTs]);

  const filteredLibrary = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return exerciseDB.slice(0, 24);
    return exerciseDB.filter(
      e => e.name.toLowerCase().includes(q) || (e.primaryMuscle || '').toLowerCase().includes(q)
    ).slice(0, 24);
  }, [searchQuery]);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.05 } }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <motion.div
      className="schedule-page-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="ws-calendar-nav">
        {DAYS.map(day => {
          const s = currentSchedule[day] || {};
          const isSelected = selectedDay === day;
          const hasEx = s.exercises?.length > 0;
          return (
            <motion.button
              key={day}
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              className={`ws-day-card ${isSelected ? 'selected' : ''} ${hasEx ? 'has-workout' : s.isRest ? 'is-rest' : ''}`}
              onClick={() => setSelectedDay(day)}
              aria-pressed={isSelected}
            >
              {isSelected && (
                <motion.span
                  layoutId="ws-selected-day-outline"
                  className="ws-day-active-ring"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                />
              )}
              <span className="ws-day-label">{day.substring(0, 3)}</span>
              <div className="ws-day-icon">
                {hasEx ? <Check size={16} strokeWidth={3} /> : s.isRest ? <Coffee size={15} /> : <CalendarIcon size={14} />}
              </div>
            </motion.button>
          );
        })}
      </motion.div>

      <SpotlightCard beam tilt variants={itemVariants} className="ws-hero-panel">
        <div className="ws-hero-header">
          <div>
            <div className="ws-hero-subtitle">{selectedDay}&apos;s Workout</div>
            <h1 className="ws-hero-title">{isRest ? 'Rest & Recovery' : dayTitle}</h1>
          </div>
          <div className="ws-hero-icon" style={{ padding: 16, background: 'var(--bg-secondary)', border: '1px solid var(--border-secondary)', borderRadius: '50%' }}>
            {isRest ? <Coffee size={36} color="var(--brand-success)" /> : <Activity size={36} color="var(--brand-primary)" />}
          </div>
        </div>

        <div className="ws-hero-stats">
          {!isRest ? (
            <>
              <div className="ws-stat-item"><Activity size={16} /> {targetMuscles.join(', ') || 'Full Body'}</div>
              <div className="ws-stat-item"><CalendarIcon size={16} /> {dayExercises.length} Exercises</div>
              <div className="ws-stat-item"><Coffee size={16} /> ~{duration} Min</div>
              <div className="ws-stat-item" style={{ background: 'rgba(48, 209, 88, 0.12)', borderColor: 'rgba(48, 209, 88, 0.32)', color: 'var(--brand-success)' }}>
                <Sparkles size={16} /> <AnimatedNumber value={recoveryScore} suffix="%" /> Recovered
              </div>
            </>
          ) : (
            <div className="ws-stat-item" style={{ background: 'rgba(48, 209, 88, 0.12)', borderColor: 'rgba(48, 209, 88, 0.32)', color: 'var(--brand-success)' }}>
              Take the day off to maximize recovery and muscle growth.
            </div>
          )}
        </div>

        <div className="ws-hero-actions" style={{ flexWrap: 'wrap' }}>
          {!isRest && (
            <>
              <MagneticButton
                className="ws-btn-primary"
                disabled={dayExercises.length === 0}
                onClick={() => navigate('/workout/active', { state: { day: dayTitle, exercises: dayExercises } })}
              >
                <Play fill="currentColor" size={20} /> Start Workout
              </MagneticButton>
              <button
                type="button"
                className="ws-btn-secondary"
                title="Add Exercise"
                aria-label="Add Exercise"
                onClick={() => setAddModalOpen(true)}
                style={{ gap: 8, padding: '0 16px', fontSize: 13, fontWeight: 600 }}
              >
                <Plus size={18} /> Add
              </button>
              <button
                type="button"
                className="ws-btn-secondary"
                title="Duplicate day to another day"
                aria-label="Duplicate day"
                disabled={dayExercises.length === 0}
                onClick={() => setDupModalOpen(true)}
              >
                <Copy size={20} />
              </button>
              <button
                type="button"
                className="ws-btn-secondary"
                title="Clear Day"
                aria-label="Clear Day"
                onClick={() => {
                  if (dayExercises.length === 0 || window.confirm(`Convert ${selectedDay} to a Rest Day and clear its exercises?`)) {
                    saveSchedule({ ...currentSchedule, [selectedDay]: { isRest: true, exercises: [] } });
                  }
                }}
              >
                <Trash2 size={20} />
              </button>
            </>
          )}
          <button
            type="button"
            className="ws-btn-secondary"
            title={isRest ? 'Switch to Training Day' : 'Mark as Rest Day'}
            aria-label={isRest ? 'Switch to Training Day' : 'Mark as Rest Day'}
            onClick={() => {
              const dayData = currentSchedule[selectedDay] || {};
              const currentlyRest = dayData.isRest === true;
              if (currentlyRest) {
                saveSchedule({ ...currentSchedule, [selectedDay]: { ...dayData, isRest: false } });
              } else if (dayExercises.length === 0 || window.confirm(`Mark ${selectedDay} as a Rest Day?`)) {
                saveSchedule({ ...currentSchedule, [selectedDay]: { isRest: true, exercises: [] } });
              }
            }}
            style={{ gap: 8, padding: '0 14px', fontSize: 13, fontWeight: 600 }}
          >
            <Coffee size={17} /> {isRest ? 'Enable Workout Day' : 'Rest Day'}
          </button>
        </div>
      </SpotlightCard>

      <div className="ws-content-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 20, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              Exercises
            </h2>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAddModalOpen(true)}>
              <Plus size={15} /> Add Exercise
            </button>
          </div>

          {!isRest && dayExercises.length > 0 ? (
            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="day-exercises">
                {(provided) => (
                  <div className="ws-exercise-list" {...provided.droppableProps} ref={provided.innerRef}>
                    {dayExercises.map((ex, index) => (
                      <Draggable key={ex.id} draggableId={String(ex.id)} index={index}>
                        {(provided) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className="ws-ex-card"
                          >
                            <div className="ws-ex-drag-handle" {...provided.dragHandleProps} aria-label="Reorder exercise">
                              <GripVertical size={20} />
                            </div>
                            <div className="ws-ex-icon" style={{ color: MUSCLE_COLORS[ex.muscle] || 'var(--text-primary)' }}>
                              <Dumbbell size={24} />
                            </div>
                            <div className="ws-ex-details">
                              <h4 className="ws-ex-name" style={{ textDecoration: ex.completed ? 'line-through' : 'none', color: ex.completed ? 'var(--text-tertiary)' : 'inherit' }}>
                                {ex.name}
                              </h4>
                              <div className="ws-ex-meta">
                                <span className="ws-ex-meta-item">{ex.sets} Sets × {ex.reps}</span>
                                <span className="ws-ex-meta-item">•</span>
                                <span className="ws-ex-meta-item">{ex.muscle || 'General'}</span>
                              </div>
                            </div>
                            <div className="ws-ex-actions">
                              <button type="button" className="ws-action-icon" aria-label={ex.completed ? 'Mark incomplete' : 'Mark complete'} onClick={() => toggleComplete(ex.id)}>
                                {ex.completed ? <X size={18} /> : <Check size={18} />}
                              </button>
                              <button type="button" className="ws-action-icon danger" aria-label={`Remove ${ex.name}`} onClick={() => removeExercise(ex.id)}>
                                <Trash2 size={18} />
                              </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
          ) : (
            <motion.div variants={itemVariants} className="ws-empty-state">
              <div className="ws-empty-icon"><CalendarIcon size={40} /></div>
              <h3 style={{ fontSize: 24, margin: '0 0 8px 0' }}>{isRest ? 'Rest Day' : 'Build Your Day'}</h3>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
                {isRest ? 'No workouts scheduled. Tap + Add Exercise to program this day.' : 'Generate a split or add exercises manually.'}
              </p>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="ws-btn-primary" onClick={() => navigate('/generator')}>
                  <Sparkles size={18} /> Generate with AI
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setAddModalOpen(true)}>
                  <Plus size={18} /> Add Exercise
                </button>
              </div>
            </motion.div>
          )}
        </div>

        <div className="ws-smart-panel">
          <SpotlightCard variants={itemVariants} className="ws-smart-card">
            <h3 className="ws-card-title"><Sparkles size={18} color="var(--brand-primary)" /> Recovery Insights</h3>
            <div className="ws-ai-box" style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <RadialGauge
                value={recoveryScore}
                size={78}
                strokeWidth={5.5}
                color={recoveryScore < 50 ? 'var(--brand-danger)' : recoveryScore < 80 ? 'var(--brand-warning)' : 'var(--brand-success)'}
                label="Ready"
              />
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                Readiness is <strong>{recoveryStatus}</strong>. {recoveryScore >= 75 ? 'You are primed for progressive overload today.' : 'Keep intensity controlled and prioritize hydration.'}
              </p>
            </div>
            <button type="button" className="ws-btn-secondary" style={{ width: '100%', marginTop: 16, fontSize: 13, padding: 12 }} onClick={() => navigate('/generator')}>
              Generate Better Split
            </button>
          </SpotlightCard>

          <SpotlightCard variants={itemVariants} className="ws-smart-card">
            <h3 className="ws-card-title"><Activity size={18} /> Muscle Recovery</h3>
            <div className="ws-recovery-list">
              {muscleRecovery.map((m, mIdx) => (
                <div key={m.name} className="ws-recovery-item">
                  <div className="ws-rec-header">
                    <span>{m.name}</span>
                    <span style={{ fontFamily: 'var(--font-mono)', color: m.pct < 50 ? 'var(--brand-danger)' : m.pct < 80 ? 'var(--brand-warning)' : 'var(--brand-success)' }}>{m.pct}%</span>
                  </div>
                  <div className="ws-rec-bar-bg">
                    <motion.div
                      className="ws-rec-bar-fill progress-bar-fill"
                      initial={{ width: 0 }}
                      animate={{ width: `${m.pct}%` }}
                      transition={{ duration: 0.75, delay: mIdx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        background: m.pct < 50 ? 'var(--brand-danger)' : m.pct < 80 ? 'var(--brand-warning)' : 'var(--brand-success)'
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </SpotlightCard>

          <SpotlightCard variants={itemVariants} className="ws-smart-card">
            <h3 className="ws-card-title"><Flame size={18} color="var(--brand-warning)" /> Weekly Overview</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{profile?.streak || 0} Days</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Current Streak</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--brand-primary)' }}>{profile?.xp || 0} XP</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>Total Earned</div>
              </div>
            </div>

            <div className="ws-heatmap-grid">
              {DAYS.map(d => {
                const exCount = currentSchedule[d]?.exercises?.length || 0;
                const level = exCount > 5 ? 3 : exCount > 2 ? 2 : exCount > 0 ? 1 : 0;
                return (
                  <div key={d} className="ws-heatmap-col" title={`${d}: ${exCount} exercises`}>
                    <div className={`ws-heatmap-cell active-${level}`}></div>
                    <div className={`ws-heatmap-cell active-${level}`}></div>
                    <div className={`ws-heatmap-cell active-${level}`}></div>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>
        </div>
      </div>

      <motion.div variants={itemVariants}>
        <h2 style={{ fontSize: 20, marginTop: 32, marginBottom: 0 }}>Quick Templates</h2>
        <div className="ws-templates-row">
          {TEMPLATES.map(t => (
            <button key={t.id} type="button" className="ws-template-card" onClick={() => applyTemplate(t)}>
              <h4 style={{ margin: '0 0 8px 0', fontSize: 16, textAlign: 'left' }}>{t.name}</h4>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--text-secondary)', textAlign: 'left' }}>{t.desc}</p>
            </button>
          ))}
        </div>
      </motion.div>

      {/* Add Exercise Modal */}
      {addModalOpen && createPortal(
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={`Add Exercise to ${selectedDay}`} onClick={() => setAddModalOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 520 }}>
            <div className="modal-header">
              <h2>Add Exercise to {selectedDay}</h2>
              <button type="button" className="modal-close" aria-label="Close modal" onClick={() => setAddModalOpen(false)}><X size={18} /></button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
              <div className="input-group">
                <label htmlFor="ws-add-sets">Sets</label>
                <input id="ws-add-sets" type="number" min="1" max="10" className="input" value={addSets} onChange={e => setAddSets(e.target.value)} />
              </div>
              <div className="input-group">
                <label htmlFor="ws-add-reps">Reps</label>
                <input id="ws-add-reps" type="text" className="input" value={addReps} onChange={e => setAddReps(e.target.value)} placeholder="8-12" />
              </div>
            </div>
            <div style={{ position: 'relative', marginBottom: 14 }}>
              <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
              <input
                type="text"
                className="input"
                placeholder="Search exercise or muscle..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                style={{ paddingLeft: 40 }}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
              {filteredLibrary.map(ex => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handleAddExerciseToDay(ex)}
                  style={{
                    width: '100%', textAlign: 'left', padding: '12px 14px', borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-primary)', background: 'var(--bg-secondary)',
                    color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 14 }}>{ex.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>{ex.primaryMuscle}</div>
                  </div>
                  <Plus size={16} color="var(--brand-primary)" />
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Duplicate Day Modal */}
      {dupModalOpen && createPortal(
        <div className="modal-overlay" role="dialog" aria-modal="true" aria-label={`Duplicate ${selectedDay}`} onClick={() => setDupModalOpen(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 400 }}>
            <div className="modal-header">
              <h2>Duplicate {selectedDay}</h2>
              <button type="button" className="modal-close" aria-label="Close modal" onClick={() => setDupModalOpen(false)}><X size={18} /></button>
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
              Choose a destination day to copy <strong>{dayTitle}</strong> ({dayExercises.length} exercises):
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {DAYS.filter(d => d !== selectedDay).map(day => (
                <button key={day} type="button" className="btn btn-secondary" onClick={() => handleDuplicateToDay(day)}>
                  {day}
                </button>
              ))}
            </div>
          </div>
        </div>,
        document.body
      )}
    </motion.div>
  );
}
