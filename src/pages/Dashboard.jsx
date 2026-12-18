import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Flame, Dumbbell, Zap, MessageSquare, Sparkles,
  Droplets, Beef, Play, Activity, Calendar, Coffee,
  LineChart, Apple, ArrowRight
} from 'lucide-react';
import { SpotlightCard, AnimatedNumber, RadialGauge, MagneticButton, KineticText } from '../components/MotionPrimitives';
import { calculateRecoveryScore, getLocalDateKey } from '../services/IntelligenceEngine';
import './Dashboard.css';

const INITIAL_MISSIONS = [
  { id: 'm1', text: "Complete today's workout", completed: false, xp: 50 },
  { id: 'm2', text: 'Drink 8 glasses of water', completed: false, xp: 20 },
  { id: 'm3', text: 'Hit your protein goal', completed: false, xp: 30 }
];

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function readDailyInteractions(storageKey, todayKey) {
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (parsed.date === todayKey) {
        return {
          waterGlasses: Number(parsed.waterGlasses) || 0,
          missions: Array.isArray(parsed.missions) ? parsed.missions : INITIAL_MISSIONS
        };
      }
    }
  } catch {
    /* ignore corrupted localStorage */
  }
  return { waterGlasses: 0, missions: INITIAL_MISSIONS };
}

export default function Dashboard() {
  const { currentUser } = useAuth();
  const { profile, workouts, schedule, nutritionLogs, weightLogs, updateProfile } = useData();
  const navigate = useNavigate();

  const firstName = currentUser?.displayName?.split(' ')[0] || 'Athlete';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const streak = profile?.streak || 0;
  const level = profile?.level || 1;
  const xp = profile?.xp || 0;
  const xpNextLevel = level * 1000;
  const xpProgress = (xp / xpNextLevel) * 100;

  const storageKey = `fitlife-daily-interactions-${currentUser?.uid || 'guest'}`;
  const todayKey = getLocalDateKey();

  const [waterGlasses, setWaterGlasses] = useState(() => readDailyInteractions(storageKey, todayKey).waterGlasses);
  const [missions, setMissions] = useState(() => readDailyInteractions(storageKey, todayKey).missions);

  const todaysNutrition = useMemo(() => {
    return (nutritionLogs || []).filter(log => getLocalDateKey(log.date) === todayKey);
  }, [nutritionLogs, todayKey]);

  const actualProtein = useMemo(() => {
    return todaysNutrition.reduce((sum, log) => sum + (Number(log.protein) || 0), 0);
  }, [todaysNutrition]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        date: todayKey,
        waterGlasses,
        missions
      }));
    } catch {
      /* ignore localStorage quota errors */
    }
  }, [storageKey, todayKey, waterGlasses, missions]);

  const saveInteractions = (water, m) => {
    localStorage.setItem(storageKey, JSON.stringify({
      date: getLocalDateKey(),
      waterGlasses: water,
      missions: m
    }));
  };

  const grantXP = (delta) => {
    const newXp = Math.max(0, (profile?.xp || 0) + delta);
    const newLevel = Math.floor(newXp / 1000) + 1;
    updateProfile({ xp: newXp, level: newLevel }).catch(() => {});
  };

  const handleWaterTap = (index) => {
    const nextAmount = index + 1 === waterGlasses ? index : index + 1;
    const clamped = Math.max(0, Math.min(8, nextAmount));
    setWaterGlasses(clamped);

    const waterMission = missions.find(m => m.id === 'm2');
    if (clamped === 8 && waterMission && !waterMission.completed) {
      const newMissions = missions.map(m => m.id === 'm2' ? { ...m, completed: true } : m);
      setMissions(newMissions);
      grantXP(20);
      saveInteractions(clamped, newMissions);
    } else {
      saveInteractions(clamped, missions);
    }
  };

  const toggleMission = (id) => {
    const mission = missions.find(m => m.id === id);
    if (!mission) return;
    const nextCompleted = !mission.completed;
    const newMissions = missions.map(m => m.id === id ? { ...m, completed: nextCompleted } : m);
    setMissions(newMissions);
    grantXP(nextCompleted ? mission.xp : -mission.xp);
    saveInteractions(waterGlasses, newMissions);
  };

  const dayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
  const todayName = DAYS[dayIndex];
  const todayPlan = schedule?.[todayName];

  const hasAnySchedule = Boolean(
    schedule && DAYS.some(d => schedule[d]?.exercises?.length > 0)
  );
  const isRestDay = !todayPlan || todayPlan.isRest || !todayPlan.exercises || todayPlan.exercises.length === 0;
  const targetMuscles = isRestDay ? [] : [...new Set(todayPlan.exercises.map(ex => ex.muscle))].filter(Boolean);
  const totalExercises = isRestDay ? 0 : todayPlan.exercises.length;
  const estimatedDuration = totalExercises * 7;
  const planTitle = isRestDay ? 'Rest & Recovery' : (todayPlan.name || todayPlan.label || `${todayName} Workout`);

  const recentWorkouts = useMemo(() => {
    return workouts ? workouts.slice(0, 3) : [];
  }, [workouts]);

  const { score: recoveryScore, status: recoveryStatus } = useMemo(() => {
    return calculateRecoveryScore(profile || {}, nutritionLogs || [], weightLogs || [], workouts || []);
  }, [profile, nutritionLogs, weightLogs, workouts]);

  const recentInsight = profile?.aiInsights?.[0] || (isRestDay ? 'Rest and recover.' : "Ready for action. Let's get to work!");

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.065 } }
  };

  const itemVariants = {
    hidden: { y: 16, opacity: 0, scale: 0.985 },
    visible: { y: 0, opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 320, damping: 26 } }
  };

  const recoveryColor = recoveryScore < 50
    ? 'var(--brand-danger)'
    : recoveryScore < 80
      ? 'var(--brand-warning)'
      : 'var(--brand-success)';

  return (
    <motion.div
      className="dashboard-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── Header ── */}
      <motion.div variants={itemVariants} className="dash-header-wrapper">
        <div className="dash-header-top">
          <div>
            <h1 className="dash-greeting"><KineticText text={`${greeting}, ${firstName}`} stagger={0.045} /></h1>
            <div className="dashboard-date">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
          </div>
          <motion.div
            className="dash-level-badge"
            whileHover={{ scale: 1.06, rotate: -1 }}
            whileTap={{ scale: 0.96 }}
          >
            <Flame size={14} /> Level <AnimatedNumber value={level} />
          </motion.div>
        </div>

        <SpotlightCard tilt className="dash-xp-container">
          <div className="dash-xp-header">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <span className="dash-live-dot" />
              <AnimatedNumber value={streak} /> Day Streak
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums' }}>
              <AnimatedNumber value={xp} /> / {xpNextLevel.toLocaleString()} XP
            </span>
          </div>
          <div className="dash-xp-bar-bg">
            <motion.div
              className="dash-xp-bar-fill progress-bar-fill"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(xpProgress, 100)}%` }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            />
          </div>
        </SpotlightCard>
      </motion.div>

      {/* ── Hero Card ── */}
      <SpotlightCard
        beam
        tilt
        variants={itemVariants}
        className="hero-workout-card"
        onClick={() => !isRestDay && navigate('/workout/active', { state: { day: planTitle, exercises: todayPlan.exercises } })}
      >
        <div className="hero-grid-texture" aria-hidden="true" />
        <div className="hero-workout-header">
          <div>
            <div className="hero-workout-eyebrow">
              <span className={`hero-status-dot ${isRestDay ? 'rest' : 'active'}`} />
              <span>{isRestDay ? 'Recovery Protocol' : 'Today’s Session'}</span>
            </div>
            <h2 className="hero-workout-title">{planTitle}</h2>
          </div>
          <motion.div
            className="hero-workout-icon"
            whileHover={{ rotate: isRestDay ? -8 : 12, scale: 1.06 }}
            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
          >
            {isRestDay ? <Coffee size={26} /> : <Dumbbell size={26} />}
          </motion.div>
        </div>

        <div className="hero-workout-details">
          {isRestDay ? (
            <div className="hero-detail-item">
              <Activity size={16} />
              <span>{hasAnySchedule ? 'Rest up and recover for tomorrow.' : 'No weekly split configured yet.'}</span>
            </div>
          ) : (
            <>
              <div className="hero-detail-item">
                <Activity size={16} />
                <span>{targetMuscles.join(', ') || 'Full Body'}</span>
              </div>
              <div className="hero-detail-item">
                <Calendar size={16} />
                <span>{totalExercises} Ex • ~{estimatedDuration} Min</span>
              </div>
            </>
          )}
        </div>

        {!isRestDay ? (
          <MagneticButton
            className="hero-start-btn"
            onClick={(e) => {
              e.stopPropagation();
              navigate('/workout/active', { state: { day: planTitle, exercises: todayPlan.exercises } });
            }}
          >
            <Play size={18} fill="currentColor" />
            <span>Start Workout</span>
            <ArrowRight size={18} className="hero-btn-arrow" />
          </MagneticButton>
        ) : !hasAnySchedule && (
          <MagneticButton
            className="hero-start-btn"
            onClick={(e) => {
              e.stopPropagation();
              navigate('/generator');
            }}
          >
            <Sparkles size={18} />
            <span>Build Weekly Plan</span>
            <ArrowRight size={18} className="hero-btn-arrow" />
          </MagneticButton>
        )}
      </SpotlightCard>

      {/* ── Interactive Grid ── */}
      <div className="interactive-grid">
        {/* Left Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {/* Quick Actions Hub */}
          <SpotlightCard variants={itemVariants} className="int-card">
            <div className="quick-hub">
              {[
                { to: '/generator', icon: Zap, label: 'Generate' },
                { to: '/coach', icon: MessageSquare, label: 'AI Coach' },
                { to: '/progress', icon: LineChart, label: 'Progress' },
                { to: '/exercises', icon: Dumbbell, label: 'Exercises' },
                { to: '/nutrition', icon: Apple, label: 'Nutrition' },
              ].map((hub) => {
                const HubIcon = hub.icon;
                return (
                  <motion.button
                    key={hub.to}
                    type="button"
                    className="hub-btn"
                    whileHover={{ y: -5, scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                    onClick={() => navigate(hub.to)}
                  >
                    <div className="hub-icon-wrap"><HubIcon size={22} /></div>
                    <span className="hub-label">{hub.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </SpotlightCard>

          {/* Daily Missions */}
          <SpotlightCard variants={itemVariants} className="int-card">
            <div className="int-card-header">
              <h3 className="int-card-title">
                <Activity size={18} color="var(--brand-primary)" /> Daily Missions
              </h3>
              <span style={{ fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-tertiary)' }}>
                {missions.filter(m => m.completed).length}/{missions.length}
              </span>
            </div>
            <div className="mission-list">
              {missions.map(m => (
                <motion.button
                  key={m.id}
                  type="button"
                  whileTap={{ scale: 0.985 }}
                  className={`mission-item ${m.completed ? 'completed' : ''}`}
                  onClick={() => toggleMission(m.id)}
                  aria-pressed={m.completed}
                >
                  <div className="mission-checkbox">
                    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                      <motion.path
                        d="M3 7.5L5.8 10.2L11.2 4"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        initial={false}
                        animate={{ pathLength: m.completed ? 1 : 0, opacity: m.completed ? 1 : 0 }}
                        transition={{ duration: 0.25, ease: 'easeOut' }}
                      />
                    </svg>
                  </div>
                  <span className="mission-text">{m.text}</span>
                  <AnimatePresence>
                    {!m.completed && (
                      <motion.span
                        className="mission-xp"
                        initial={{ opacity: 0, scale: 0.85 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        transition={{ duration: 0.16 }}
                      >
                        +{m.xp} XP
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              ))}
            </div>
          </SpotlightCard>
        </div>

        {/* Right Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {/* Interactive Trackers Container */}
          <SpotlightCard variants={itemVariants} className="int-card" style={{ gap: 'var(--space-5)' }}>
            {/* Water */}
            <div>
              <div className="int-card-header" style={{ marginBottom: 'var(--space-2)' }}>
                <h3 className="int-card-title" style={{ fontSize: 16 }}><Droplets size={18} color="#3b82f6" /> Hydration</h3>
                <span style={{ fontSize: 13, fontWeight: 700, fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                  <AnimatedNumber value={waterGlasses} /> / 8
                </span>
              </div>
              <div className="water-glasses">
                {[...Array(8)].map((_, i) => (
                  <motion.button
                    key={i}
                    type="button"
                    className={`water-glass ${i < waterGlasses ? 'filled' : ''}`}
                    whileHover={{ y: -2 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => handleWaterTap(i)}
                    aria-label={`Set water intake to ${i + 1 === waterGlasses ? i : i + 1} glasses`}
                  >
                    <motion.div
                      className="water-glass-fill"
                      initial={false}
                      animate={{ height: i < waterGlasses ? '100%' : '0%' }}
                      transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                    >
                      {i < waterGlasses && <span className="water-wave-crest" aria-hidden="true" />}
                    </motion.div>
                  </motion.button>
                ))}
              </div>
            </div>

            {/* Protein */}
            <div>
              <div className="int-card-header" style={{ marginBottom: 'var(--space-2)' }}>
                <h3 className="int-card-title" style={{ fontSize: 16 }}><Beef size={18} color="var(--brand-success)" /> Protein</h3>
              </div>
              <div className="protein-tracker">
                <div className="protein-info">
                  <span className="protein-amount"><AnimatedNumber value={actualProtein} suffix="g" /></span>
                  <span className="protein-target">Logged Today</span>
                </div>
                <motion.button
                  type="button"
                  className="protein-add-btn"
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.92 }}
                  onClick={() => navigate('/nutrition')}
                  aria-label="Log protein in Nutrition"
                >
                  <Zap size={22} fill="currentColor" />
                </motion.button>
              </div>
            </div>
          </SpotlightCard>

          {/* AI Coach Compact with SVG Gauge */}
          <SpotlightCard variants={itemVariants} className="int-card ai-coach-card" style={{ padding: '18px' }}>
            <div className="ai-smart-card">
              <RadialGauge
                value={recoveryScore}
                size={84}
                strokeWidth={6}
                color={recoveryColor}
                label="Ready"
              />
              <div className="ai-text-box">
                <div>
                  <div className="ai-recommendation">{recoveryStatus} Readiness</div>
                  <div className="ai-reason" style={{ fontSize: 13, lineHeight: 1.45, marginTop: 4 }}>{recentInsight}</div>
                </div>
                <button type="button" className="int-card-action" style={{ marginTop: 10, background: 'none', border: 'none', padding: 0, textAlign: 'left' }} onClick={() => navigate('/coach')}>
                  Talk to Coach <ArrowRight size={14} style={{ display: 'inline', verticalAlign: 'middle', marginLeft: 4 }} />
                </button>
              </div>
            </div>
          </SpotlightCard>

          {/* Streak Visualizer */}
          <SpotlightCard variants={itemVariants} className="int-card">
            <div className="int-card-header">
              <h3 className="int-card-title" style={{ fontSize: 16 }}><Flame size={18} color="var(--brand-warning)" /> Weekly Consistency</h3>
            </div>
            <div className="streak-visualizer">
              {DAYS.map((day, index) => {
                const isToday = index === dayIndex;
                const targetDate = new Date();
                targetDate.setDate(targetDate.getDate() - (dayIndex - index));
                const targetDateStr = getLocalDateKey(targetDate);
                const isCompleted = workouts?.some(w => getLocalDateKey(w.createdAt || w.date) === targetDateStr);

                return (
                  <div key={day} className={`streak-day ${isToday ? 'today' : ''} ${isCompleted ? 'completed' : ''}`}>
                    <span className="streak-day-label">{day.substring(0, 3)}</span>
                    <motion.div
                      className="streak-day-circle"
                      initial={isCompleted ? { scale: 0.7 } : false}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 360, damping: 20, delay: index * 0.04 }}
                    >
                      <svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                        <path d="M3 7.5L5.8 10.2L11.2 4" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </motion.div>
                  </div>
                );
              })}
            </div>
          </SpotlightCard>
        </div>
      </div>

      {/* ── Recent Activity ── */}
      {recentWorkouts.length > 0 && (
        <motion.div variants={itemVariants} style={{ marginTop: 'var(--space-2)' }}>
          <div className="section-header">
            <h2 className="section-title">Recent Workouts</h2>
            <button type="button" className="section-link" onClick={() => navigate('/analytics')} style={{ cursor: 'pointer', background: 'none', border: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              View All <ArrowRight size={16} />
            </button>
          </div>
          <div className="recent-list">
            {recentWorkouts.map((workout, index) => {
              const durationMins = workout.durationMinutes ?? (workout.duration ? Math.floor(workout.duration / 60) : 0);
              const displayDate = new Date(workout.createdAt || workout.date).toLocaleDateString();
              return (
                <motion.button
                  key={workout.id || index}
                  type="button"
                  className="recent-item"
                  whileHover={{ x: 4 }}
                  whileTap={{ scale: 0.99 }}
                  onClick={() => navigate('/analytics')}
                >
                  <div className="recent-info">
                    <div className="recent-icon">
                      <Dumbbell size={18} />
                    </div>
                    <div className="recent-details">
                      <h4>{workout.name || 'Custom Workout'}</h4>
                      <p>{displayDate} • {durationMins} min</p>
                    </div>
                  </div>
                  <ArrowRight size={16} color="var(--text-tertiary)" />
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
