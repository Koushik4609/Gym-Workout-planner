import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useData } from '../contexts/DataContext';
import { generateWorkoutPlanAI } from '../services/aiService';
import { getPlanSummary } from '../data/workoutAlgorithm';
import { exercises } from '../data/exercises';
import { motion } from 'framer-motion';
import { Zap, RefreshCw, Save, CheckCircle, Dumbbell, Clock, BarChart3, AlertCircle, X, ChevronRight } from 'lucide-react';
import ExerciseVisualizer from '../components/ExerciseVisualizer';
import { SpotlightCard, AnimatedNumber } from '../components/MotionPrimitives';

const MUSCLE_COLORS = {
  Chest: 'badge-chest', Back: 'badge-back', Lats: 'badge-back',
  Shoulders: 'badge-shoulders', Biceps: 'badge-biceps', Triceps: 'badge-triceps',
  Forearms: 'badge-biceps', Legs: 'badge-legs', Quads: 'badge-legs',
  Hamstrings: 'badge-legs', Glutes: 'badge-legs', Calves: 'badge-legs',
  Abs: 'badge-abs', Core: 'badge-abs'
};

function getBestMatch(searchName, allExercises) {
  const normalize = (str) => str.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 2);
  const searchWords = normalize(searchName);
  if (searchWords.length === 0) return null;
  
  let bestMatch = null;
  let maxScore = 0;

  for (const ex of allExercises) {
    // First try exact includes
    const s1 = searchName.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
    const s2 = ex.name.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').trim();
    if (s1 === s2 || s1.includes(s2) || s2.includes(s1)) {
      return ex;
    }

    const dbWords = normalize(ex.name);
    let overlap = 0;
    for (const sw of searchWords) {
      if (dbWords.some(dw => dw === sw || dw.includes(sw) || sw.includes(dw))) {
        overlap++;
      }
    }
    const score = overlap / Math.max(searchWords.length, dbWords.length);
    if (score > maxScore) {
      maxScore = score;
      bestMatch = ex;
    }
  }
  
  return maxScore >= 0.5 ? bestMatch : null;
}

export default function WorkoutGenerator() {
  const { profile: dataProfile, updateSchedule } = useData();

  const [localSettings, setLocalSettings] = useState({
    daysPerWeek: dataProfile?.daysPerWeek || dataProfile?.workoutDays || 4,
    splitType: 'PPL'
  });
  const [schedule, setSchedule] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedExercise, setSelectedExercise] = useState(null);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!selectedExercise) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedExercise(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedExercise]);

  async function handleGenerate() {
    setGenerating(true);
    setSaved(false);
    setErrorMsg('');
    try {
      const payload = { ...dataProfile, ...localSettings };
      const plan = await generateWorkoutPlanAI(payload);
      setSchedule(plan);
    } catch (error) {
      console.error(error);
      setErrorMsg(error?.message || 'Failed to generate workout plan. Please try again.');
    } finally {
      setGenerating(false);
    }
  }

  async function handleSave() {
    if (!schedule || !updateSchedule || saving) return;
    setSaving(true);
    setErrorMsg('');
    try {
      const weekSchedule = { ...schedule };
      delete weekSchedule.summaryReasoning;
      await updateSchedule(weekSchedule);
      setSaved(true);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save schedule. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const summary = schedule
    ? getPlanSummary(
        DAYS.reduce((acc, d) => {
          if (schedule[d] && typeof schedule[d] === 'object') acc[d] = schedule[d];
          return acc;
        }, {})
      )
    : null;

  return (
    <div className="animate-fadeIn page-transition" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>

      {/* ── Header ── */}
      <div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-2xl)', margin: 0 }}>AI Workout Generator</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 4 }}>Generate a personalized plan based on your profile</p>
      </div>

      {/* ── Config Card ── */}
      <div className="card glass-premium">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ padding: 'var(--space-3)', background: 'rgba(255,255,255,0.03)', borderRadius: 'var(--radius-md)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
            <p style={{ margin: '0 0 8px 0' }}><strong>Profile Data Linked:</strong></p>
            <p style={{ margin: 0 }}>Goal: {dataProfile?.fitnessGoal || 'Not set'} • Level: {dataProfile?.experience || 'Not set'} • Location: {dataProfile?.workoutLocation || 'Not set'}</p>
          </div>
          
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <div className="input-group">
              <label>Days / Week</label>
              <select className="input select" value={localSettings.daysPerWeek} onChange={e => setLocalSettings(p => ({ ...p, daysPerWeek: parseInt(e.target.value) }))} style={{ width: '100%' }}>
                <option value={3}>3 days</option>
                <option value={4}>4 days</option>
                <option value={5}>5 days</option>
                <option value={6}>6 days</option>
              </select>
            </div>
            <div className="input-group">
              <label>Split Type</label>
              <select className="input select" value={localSettings.splitType} onChange={e => setLocalSettings(p => ({ ...p, splitType: e.target.value }))} style={{ width: '100%' }}>
                <option value="UpperLower">Upper / Lower</option>
                <option value="PPL">Push Pull Legs</option>
                <option value="Arnold">Arnold Split</option>
                <option value="FullBody">Full Body</option>
              </select>
            </div>
          </div>
        </div>

        {errorMsg && (
          <div style={{ marginTop: 'var(--space-3)', padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
            {errorMsg}
          </div>
        )}

        {/* Buttons — stacked full-width on mobile */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', marginTop: 'var(--space-5)' }}>
          <button type="button" className="btn btn-primary btn-lg w-full" onClick={handleGenerate} disabled={generating} style={{ minHeight: 52 }}>
            {generating ? (
              <><span className="spinner" style={{ width: 18, height: 18, borderWidth: 2, borderTopColor: 'var(--brand-on-primary)' }} /> Generating...</>
            ) : (
              <><Zap size={18} /> Generate Workout Plan</>
            )}
          </button>
          {schedule && (
            <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
              <button type="button" className="btn btn-secondary" onClick={handleGenerate} disabled={generating} style={{ flex: 1 }}>
                <RefreshCw size={16} /> Regenerate
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleSave} disabled={generating || saving} style={{ flex: 1 }}>
                {saved ? <><CheckCircle size={16} /> Saved!</> : saving ? 'Saving...' : <><Save size={16} /> Save</>}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Summary Stats ── */}
      {summary && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}
        >
          {[
            { icon: <Dumbbell size={20} style={{ color: 'var(--brand-primary-light)' }} />, value: summary.totalExercises, label: 'Exercises' },
            { icon: <BarChart3 size={20} style={{ color: 'var(--brand-success)' }} />, value: summary.trainingDays, label: 'Training Days' },
            { icon: <Clock size={20} style={{ color: 'var(--brand-secondary)' }} />, value: summary.restDays, label: 'Rest Days' },
            { icon: <Zap size={20} style={{ color: 'var(--brand-warning)' }} />, value: summary.muscleGroups.length, label: 'Muscle Groups' },
          ].map((stat, i) => (
            <SpotlightCard
              key={i}
              className="card glass-premium"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.28, delay: i * 0.05 }}
              style={{ padding: 'var(--space-4)', textAlign: 'center' }}
            >
              <div style={{ marginBottom: 6 }}>{stat.icon}</div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 800 }}>
                <AnimatedNumber value={stat.value} />
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>{stat.label}</div>
            </SpotlightCard>
          ))}
        </motion.div>
      )}

      {/* ── Generated Plan ── */}
      {schedule && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
        >
          {schedule.summaryReasoning && (
            <SpotlightCard className="card glass-premium" style={{ padding: 'var(--space-4)', background: 'var(--bg-secondary)', border: '1px solid var(--border-secondary)', color: 'var(--text-primary)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontWeight: 700, fontSize: 16 }}>
                <Zap size={20} color="var(--brand-primary)" /> Why this plan?
              </div>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                {schedule.summaryReasoning}
              </p>
            </SpotlightCard>
          )}
          {DAYS.map((day, dayIdx) => {
            const dayData = schedule[day];
            if (!dayData || dayData.isRest) return null;
            return (
              <motion.div
                key={day}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: dayIdx * 0.06, ease: [0.16, 1, 0.3, 1] }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-3)' }}>
                  <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 'var(--text-lg)' }}>{day}</h3>
                  <span className="badge badge-primary">{dayData.label || dayData.name || 'Workout'}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {(dayData.exercises || []).map((ex) => {
                    const fullEx = getBestMatch(ex.name, exercises);
                    return (
                      <SpotlightCard
                        key={ex.id}
                        className={`card glass-premium ${fullEx ? 'card-interactive' : ''}`}
                        style={{ padding: 'var(--space-4)', cursor: fullEx ? 'pointer' : 'default' }}
                        onClick={() => { if (fullEx) setSelectedExercise(fullEx); }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                          <h4 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14, flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                            {ex.name}
                            {fullEx && <ChevronRight size={14} style={{ opacity: 0.4 }} />}
                          </h4>
                          <span className={`badge ${MUSCLE_COLORS[ex.muscle] || 'badge-primary'}`} style={{ flexShrink: 0 }}>{ex.muscle}</span>
                        </div>
                      <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 'var(--text-lg)', fontWeight: 800, color: 'var(--brand-primary-light)' }}>{ex.sets}</div>
                          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Sets</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 'var(--text-lg)', fontWeight: 800, color: 'var(--brand-primary-light)' }}>{ex.reps}</div>
                          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Reps</div>
                        </div>
                        <div style={{ textAlign: 'center' }}>
                          <div style={{ fontSize: 'var(--text-lg)', fontWeight: 800, color: 'var(--brand-primary-light)' }}>{ex.rest}s</div>
                          <div style={{ fontSize: 10, color: 'var(--text-tertiary)', textTransform: 'uppercase' }}>Rest</div>
                        </div>
                        <span className="badge badge-secondary" style={{ fontSize: 10, marginLeft: 'auto', alignSelf: 'center' }}>{ex.difficulty}</span>
                      </div>
                      </SpotlightCard>
                    );
                  })}
                </div>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* ── Empty State ── */}
      {!schedule && !generating && (
        <div className="card glass-premium" style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🧠</div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: 8 }}>Ready to Generate Your Plan?</h3>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
            Configure your preferences above and let our AI create a personalized workout plan tailored to your goals.
          </p>
        </div>
      )}

      {/* ── Generating Animation ── */}
      {generating && (
        <div className="card glass-premium" style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
          <div className="loading-dots"><span /><span /><span /></div>
          <h3 style={{ marginTop: 'var(--space-4)', fontFamily: 'var(--font-display)' }}>AI is crafting your perfect plan...</h3>
          <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>Analyzing your profile, selecting optimal exercises, and building your split.</p>
        </div>
      )}

      {/* ── EXERCISE DETAIL MODAL ── */}
      {selectedExercise && createPortal(
        <div onClick={() => setSelectedExercise(null)} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex',
          alignItems: 'flex-end', justifyContent: 'center'
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--bg-primary)', width: '100%', maxHeight: '92vh',
            overflowY: 'auto', WebkitOverflowScrolling: 'touch',
            borderRadius: 'var(--radius-xl) var(--radius-xl) 0 0', position: 'relative'
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--border-secondary)' }} />
            </div>
            <div style={{
              position: 'sticky', top: 0, background: 'var(--bg-primary)', zIndex: 10,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '8px var(--space-5) var(--space-3)', borderBottom: '1px solid var(--border-primary)'
            }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)' }}>{selectedExercise.name}</h2>
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Close exercise modal" onClick={() => setSelectedExercise(null)} style={{ width: 36, height: 36 }}><X size={20} /></button>
            </div>
            <div style={{ padding: 'var(--space-4) var(--space-5) var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
              <ExerciseVisualizer exerciseId={selectedExercise.id} exerciseName={selectedExercise.name} />
              <div>
                <h4 style={{ marginBottom: 'var(--space-3)', fontSize: 14, fontWeight: 700 }}>Instructions</h4>
                <ol style={{ paddingLeft: 'var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  {(selectedExercise.instructions || []).map((step, i) => <li key={i} style={{ marginBottom: 8 }}>{step}</li>)}
                </ol>
                {selectedExercise.proTips && selectedExercise.proTips.length > 0 && (
                  <div style={{ padding: 'var(--space-3) var(--space-4)', background: 'rgba(245,158,11,0.08)', borderLeft: '3px solid var(--brand-warning)', borderRadius: '0 var(--radius-md) var(--radius-md) 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 'var(--space-4)' }}>
                    💡 <strong>Pro Tips:</strong>
                    <ul style={{ paddingLeft: 'var(--space-4)', margin: '8px 0 0 0' }}>
                      {selectedExercise.proTips.map((tip, i) => <li key={i}>{tip}</li>)}
                    </ul>
                  </div>
                )}
              </div>
              <div>
                <h4 style={{ marginBottom: 'var(--space-3)', fontSize: 14, fontWeight: 700 }}>Common Mistakes</h4>
                <div style={{ padding: 'var(--space-3) var(--space-4)', background: 'rgba(239,68,68,0.04)', borderLeft: '3px solid var(--brand-danger)', borderRadius: '0 var(--radius-md) var(--radius-md) 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--brand-danger)', fontWeight: 700, marginBottom: 8 }}>
                    <AlertCircle size={14} /> Avoid these:
                  </div>
                  <ul style={{ paddingLeft: 'var(--space-4)', margin: 0 }}>
                    {(selectedExercise.commonMistakes || []).map((m, i) => <li key={i} style={{ marginBottom: 4 }}>{m}</li>)}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>, document.body
      )}

    </div>
  );
}
