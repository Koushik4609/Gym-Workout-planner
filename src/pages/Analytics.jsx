import { useRef, useState, useMemo } from 'react';
import {
  LineChart, Line, ComposedChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer
} from 'recharts';
import {
  Calendar, Flame, Dumbbell, Timer, TrendingUp, Download, Share2, Sparkles,
  Target, Award, Activity, Brain, ArrowUpRight, CheckCircle2
} from 'lucide-react';
import { useData } from '../contexts/DataContext';
import { generateProfileInsights } from '../services/aiService';
import { getLocalDateKey } from '../services/IntelligenceEngine';
import { motion } from 'framer-motion';
import { SpotlightCard, AnimatedNumber } from '../components/MotionPrimitives';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import './Analytics.css';

export default function Analytics() {
  const { workouts, prs, profile, weightLogs, nutritionLogs } = useData();
  const reportRef = useRef(null);

  const [activeTrendTab, setActiveTrendTab] = useState('Weekly');
  const [aiInsights, setAiInsights] = useState(() => profile?.aiInsights || []);
  const [generatingSummary, setGeneratingSummary] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const allWorkouts = useMemo(() => workouts || [], [workouts]);
  const totalWorkouts = allWorkouts.length;
  const totalVolume = allWorkouts.reduce((acc, curr) => acc + (Number(curr.volumeLifted) || 0), 0);
  const totalCalories = allWorkouts.reduce((acc, curr) => acc + (Number(curr.caloriesBurned) || 0), 0);
  const totalMinutes = allWorkouts.reduce((acc, curr) => acc + (Number(curr.durationMinutes) || 0), 0);
  const avgDuration = totalWorkouts ? Math.round(totalMinutes / totalWorkouts) : 0;

  const today = new Date();
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    return getLocalDateKey(d);
  }).reverse();

  const workoutDays = new Set(allWorkouts.map(w => getLocalDateKey(w.createdAt || w.date)).filter(Boolean));
  const weeklyConsistency = Math.round((last7Days.filter(d => workoutDays.has(d)).length / 7) * 100);

  const chartData = useMemo(() => {
    const daysWindow = activeTrendTab === 'Weekly' ? 7 : activeTrendTab === 'Monthly' ? 30 : 365;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysWindow);

    const timelineMap = {};
    allWorkouts.forEach(w => {
      const rawDate = w.createdAt || w.date;
      const dObj = new Date(rawDate);
      if (Number.isNaN(dObj.getTime()) || dObj < cutoff) return;
      const key = getLocalDateKey(dObj);
      if (!timelineMap[key]) timelineMap[key] = { date: key, calories: 0, volume: 0, duration: 0 };
      timelineMap[key].calories += Number(w.caloriesBurned) || 0;
      timelineMap[key].volume += Number(w.volumeLifted) || 0;
      timelineMap[key].duration += Number(w.durationMinutes) || 0;
    });

    const sorted = Object.values(timelineMap).sort((a, b) => new Date(a.date) - new Date(b.date));
    return sorted.length > 0 ? sorted : [{ date: 'No logs', volume: 0, calories: 0 }];
  }, [allWorkouts, activeTrendTab]);

  const strengthData = [
    {
      date: 'Previous',
      bench: Number(prs?.bench?.previous) || 0,
      squat: Number(prs?.squat?.previous) || 0,
      deadlift: Number(prs?.deadlift?.previous) || 0
    },
    {
      date: 'Current',
      bench: Number(prs?.bench?.current) || 0,
      squat: Number(prs?.squat?.current) || 0,
      deadlift: Number(prs?.deadlift?.current) || 0
    }
  ];

  const weightData = (weightLogs || []).length > 0
    ? [...weightLogs]
        .sort((a, b) => new Date(a.date) - new Date(b.date))
        .map(log => ({
          date: new Date(log.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
          weight: Number(log.weight) || 0,
          target: Number(profile?.goalWeight || log.weight) || 0
        }))
    : [{ date: 'Today', weight: Number(profile?.weight) || 0, target: Number(profile?.goalWeight || profile?.weight) || 0 }];

  const contributionCells = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() - (27 - i));
    const dateStr = getLocalDateKey(d);
    const dailyCount = allWorkouts.filter(w => getLocalDateKey(w.createdAt || w.date) === dateStr).length;
    return Math.min(4, dailyCount);
  });

  const twoDaysAgo = new Date(today);
  twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
  const recentWorkouts = allWorkouts.filter(w => new Date(w.createdAt || w.date) >= twoDaysAgo);

  const getMuscleStatus = (muscleName) => {
    const m = muscleName.toLowerCase();
    const aliases = m === 'arms' ? ['bicep', 'tricep', 'arm', 'forearm'] : m === 'legs' ? ['leg', 'quad', 'hamstring', 'glute', 'calf'] : [m];
    const wasTrained = recentWorkouts.some(w =>
      w.exercises?.some(ex => aliases.some(a => (ex.muscle || ex.name || '').toLowerCase().includes(a)))
    );
    if (wasTrained) return { class: 'status-fatigued', label: 'Needs Rest' };
    return { class: 'status-recovered', label: 'Recovered' };
  };

  const benchCur = Number(prs?.bench?.current) || 0;
  const squatCur = Number(prs?.squat?.current) || 0;
  const deadliftCur = Number(prs?.deadlift?.current) || 0;
  const ohpCur = Number(prs?.ohp?.current) || 0;

  const recentMilestones = useMemo(() => {
    const items = [];
    if (benchCur) items.push({ title: 'Bench Press PR', desc: `Best lift: ${benchCur}kg`, improved: true });
    if (squatCur) items.push({ title: 'Squat PR', desc: `Best lift: ${squatCur}kg`, improved: true });
    if (deadliftCur) items.push({ title: 'Deadlift PR', desc: `Best lift: ${deadliftCur}kg`, improved: true });
    if (items.length === 0) {
      items.push({ title: 'Ready for First PR', desc: 'Log completed sets in Active Workout to track records.', improved: false });
    }
    return items.slice(0, 3);
  }, [benchCur, squatCur, deadliftCur]);

  const strongestLift = useMemo(() => {
    const candidates = [
      { name: 'Bench Press', val: benchCur },
      { name: 'Squat', val: squatCur },
      { name: 'Deadlift', val: deadliftCur },
      { name: 'Overhead Press', val: ohpCur }
    ].filter(c => c.val > 0);
    if (candidates.length === 0) return 'None logged yet';
    candidates.sort((a, b) => b.val - a.val);
    return `${candidates[0].name} (${candidates[0].val}kg)`;
  }, [benchCur, squatCur, deadliftCur, ohpCur]);

  const mostTrainedMuscle = useMemo(() => {
    const counts = {};
    allWorkouts.forEach(w => {
      (w.exercises || []).forEach(ex => {
        const m = ex.muscle || 'General';
        counts[m] = (counts[m] || 0) + 1;
      });
    });
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
    return top ? top[0] : (allWorkouts[0]?.name || 'Not enough data');
  }, [allWorkouts]);

  async function handlePrintPDF() {
    if (!reportRef.current) return;
    try {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      const canvas = await html2canvas(reportRef.current, { scale: 2, backgroundColor: isLight ? '#F2F2F7' : '#090A0D' });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pageWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight);
      heightLeft -= pageHeight;
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pageWidth, imgHeight);
        heightLeft -= pageHeight;
      }
      pdf.save('FitLife_Intelligence_Report.pdf');
    } catch (err) {
      console.error('PDF generation failed', err);
      setStatusMessage('Failed to export PDF report.');
    }
  }

  async function handleShareProgress() {
    const summaryText = `FitLife Progress — ${totalWorkouts} workouts logged, ${totalVolume.toLocaleString()}kg volume, ${profile?.streak || 0} day streak, Level ${profile?.level || 1}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'My FitLife Progress', text: summaryText });
        setStatusMessage('Progress shared!');
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(summaryText);
        setStatusMessage('Progress summary copied to clipboard.');
      }
    } catch {
      /* user cancelled share */
    }
  }

  async function handleGenerateAISummary() {
    if (generatingSummary) return;
    setGeneratingSummary(true);
    setStatusMessage('');
    try {
      const insights = await generateProfileInsights({ profile, prs, workouts: allWorkouts, weightLogs, nutritionLogs });
      if (insights.length > 0) {
        setAiInsights(insights);
        setStatusMessage('AI summary updated from your latest logs.');
      } else {
        setStatusMessage('Log a few workouts or check your AI API key to generate custom insights.');
      }
    } catch {
      setStatusMessage('Could not generate AI summary right now.');
    } finally {
      setGeneratingSummary(false);
    }
  }

  const displayedInsights = aiInsights.length > 0
    ? aiInsights
    : [
        totalWorkouts > 0
          ? `You have logged ${totalWorkouts} workout${totalWorkouts === 1 ? '' : 's'} totaling ${totalVolume.toLocaleString()}kg lifted.`
          : 'Complete your first workout to unlock volume and strength insights.',
        `Your 7-day consistency is ${weeklyConsistency}%. ${weeklyConsistency >= 60 ? 'Strong weekly cadence.' : 'Aim for 3–5 sessions per week for optimal hypertrophy.'}`,
        `Strongest recorded lift: ${strongestLift}.`
      ];

  const containerVars = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.08 } } };
  const itemVars = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0 } };

  return (
    <motion.div className="analytics-page-container" variants={containerVars} initial="hidden" animate="visible" ref={reportRef}>
      {/* ── 1. Hero Analytics Header ── */}
      <SpotlightCard variants={itemVars} className="analytics-hero">
        <div>
          <h1>Analytics</h1>
          <div className="analytics-hero-sub">Your body is getting stronger every week.</div>
        </div>
        <div className="analytics-hero-pills">
          <div className="analytics-pill">
            <div className="analytics-pill-icon" style={{ background: 'var(--brand-warning)', color: '#090A0D' }}><Flame size={14} /></div>
            <AnimatedNumber value={profile?.streak || 0} /> Day Streak
          </div>
          <div className="analytics-pill">
            <div className="analytics-pill-icon" style={{ background: 'var(--brand-primary)', color: 'var(--brand-on-primary)' }}><Award size={14} /></div>
            Level <AnimatedNumber value={profile?.level || 1} />
          </div>
          <div className="analytics-pill">
            <div className="analytics-pill-icon" style={{ background: 'var(--brand-success)', color: '#090A0D' }}><Target size={14} /></div>
            Consistency: <AnimatedNumber value={weeklyConsistency} suffix="%" />
          </div>
        </div>
      </SpotlightCard>

      {statusMessage && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border-secondary)', fontSize: 13, color: 'var(--text-primary)' }}>
          {statusMessage}
        </div>
      )}

      {/* ── 2. All-Time Summary Card ── */}
      <SpotlightCard variants={itemVars} className="card glass-premium">
        <h2 className="analytics-section-title" style={{ marginBottom: 'var(--space-4)' }}>Training Summary</h2>
        <div className="analytics-summary-grid">
          <div className="analytics-summary-item">
            <div className="analytics-summary-header"><Calendar size={14} color="var(--brand-primary)" /> Workouts</div>
            <div className="analytics-summary-value"><AnimatedNumber value={totalWorkouts} /></div>
            <div className="analytics-mini-progress"><motion.div className="analytics-mini-progress-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((totalWorkouts / 20) * 100, 100)}%` }} transition={{ duration: 0.8 }} /></div>
          </div>
          <div className="analytics-summary-item">
            <div className="analytics-summary-header"><Flame size={14} color="var(--brand-danger)" /> Calories</div>
            <div className="analytics-summary-value"><AnimatedNumber value={totalCalories} /></div>
            <div className="analytics-mini-progress"><motion.div className="analytics-mini-progress-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((totalCalories / 5000) * 100, 100)}%` }} transition={{ duration: 0.85 }} style={{ background: 'var(--brand-danger)' }} /></div>
          </div>
          <div className="analytics-summary-item">
            <div className="analytics-summary-header"><Timer size={14} color="var(--brand-warning)" /> Avg Duration</div>
            <div className="analytics-summary-value"><AnimatedNumber value={avgDuration} suffix="m" /></div>
            <div className="analytics-mini-progress"><motion.div className="analytics-mini-progress-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((avgDuration / 90) * 100, 100)}%` }} transition={{ duration: 0.9 }} style={{ background: 'var(--brand-warning)' }} /></div>
          </div>
          <div className="analytics-summary-item">
            <div className="analytics-summary-header"><Dumbbell size={14} color="var(--brand-success)" /> Volume</div>
            <div className="analytics-summary-value"><AnimatedNumber value={totalVolume} suffix="kg" /></div>
            <div className="analytics-mini-progress"><motion.div className="analytics-mini-progress-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((totalVolume / 25000) * 100, 100)}%` }} transition={{ duration: 0.95 }} style={{ background: 'var(--brand-success)' }} /></div>
          </div>
          <div className="analytics-summary-item">
            <div className="analytics-summary-header"><Activity size={14} color="var(--text-primary)" /> Consistency</div>
            <div className="analytics-summary-value"><AnimatedNumber value={weeklyConsistency} suffix="%" /></div>
            <div className="analytics-mini-progress"><motion.div className="analytics-mini-progress-fill" initial={{ width: 0 }} animate={{ width: `${weeklyConsistency}%` }} transition={{ duration: 1 }} style={{ background: 'var(--text-primary)' }} /></div>
          </div>
        </div>
      </SpotlightCard>

      <div className="analytics-two-col">
        {/* ── 3. Personal Best Timeline ── */}
        <motion.div variants={itemVars}>
          <h2 className="analytics-section-title">Personal Records</h2>
          <div className="analytics-pb-timeline">
            {recentMilestones.map((m, idx) => (
              <div key={idx} className="analytics-pb-item">
                <div className={`analytics-pb-icon ${m.improved ? 'improved' : ''}`}>
                  {m.improved ? <ArrowUpRight size={20} /> : <Dumbbell size={20} color="var(--text-secondary)" />}
                </div>
                <div className="analytics-pb-content">
                  <div className="analytics-pb-title">{m.title}</div>
                  <div className="analytics-pb-desc">{m.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ── 4. Muscle Recovery Heatmap & Activity Map ── */}
        <motion.div variants={itemVars} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <div>
            <h2 className="analytics-section-title">Muscle Recovery</h2>
            <div className="analytics-heatmap-grid">
              {['Chest', 'Back', 'Legs', 'Shoulders', 'Arms', 'Core'].map(muscle => {
                const status = getMuscleStatus(muscle);
                return (
                  <div key={muscle} className={`analytics-muscle-pill ${status.class}`}>
                    <div className="analytics-muscle-name">{muscle}</div>
                    <div className="analytics-muscle-status">{status.label} <div className="muscle-dot"></div></div>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="analytics-section-title">Activity Map</h2>
            <div className="card glass" style={{ padding: 'var(--space-4)' }}>
              <div className="analytics-contribution-container">
                <div className="analytics-contribution-grid">
                  {contributionCells.map((intensity, i) => (
                    <div key={i} className={`contribution-cell contrib-${intensity}`} title={`${intensity} workouts`}></div>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-tertiary)', marginTop: 8 }}>
                <span>28 Days Ago</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <span>Less</span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <div className="contribution-cell"></div>
                    <div className="contribution-cell contrib-1"></div>
                    <div className="contribution-cell contrib-2"></div>
                    <div className="contribution-cell contrib-3"></div>
                    <div className="contribution-cell contrib-4"></div>
                  </div>
                  <span>More</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── 5. AI Insights ── */}
      <motion.div variants={itemVars} className="card glass-premium analytics-ai-card">
        <h2 className="analytics-section-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={22} color="var(--brand-primary)" /> AI Intelligence
        </h2>
        <div className="analytics-ai-list">
          {displayedInsights.map((insight, i) => (
            <div key={i} className="analytics-ai-item">
              {i === 0 ? <Brain size={18} className="analytics-ai-icon" /> : i === 1 ? <TrendingUp size={18} className="analytics-ai-icon" /> : <CheckCircle2 size={18} className="analytics-ai-icon" style={{ color: 'var(--brand-success)' }} />}
              <div className="analytics-ai-text">{insight}</div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* ── 6. Strength Progress ── */}
      <motion.div variants={itemVars} className="card glass">
        <h2 className="analytics-section-title">Strength Progress</h2>
        <div className="analytics-chart-wrapper">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={strengthData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-primary)" />
              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} width={40} />
              <RechartsTooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', borderRadius: 12 }} />
              <Line type="monotone" dataKey="bench" stroke="#0A84FF" strokeWidth={3} dot={{ r: 4, fill: '#0A84FF' }} name="Bench Press" />
              <Line type="monotone" dataKey="squat" stroke="#30D158" strokeWidth={3} dot={{ r: 4, fill: '#30D158' }} name="Squat" />
              <Line type="monotone" dataKey="deadlift" stroke="#FF9F0A" strokeWidth={3} dot={{ r: 4, fill: '#FF9F0A' }} name="Deadlift" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </motion.div>

      <div className="analytics-two-col">
        {/* ── 7. Workout Trends ── */}
        <motion.div variants={itemVars} className="card glass">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-4)', gap: 8, flexWrap: 'wrap' }}>
            <h2 className="analytics-section-title" style={{ margin: 0 }}>Trends</h2>
            <div className="tabs">
              {['Weekly', 'Monthly', 'Yearly'].map(t => (
                <button key={t} type="button" className={`tab ${activeTrendTab === t ? 'active' : ''}`} onClick={() => setActiveTrendTab(t)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div style={{ height: 200, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData}>
                <defs>
                  <linearGradient id="colorTrend" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--brand-primary)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--brand-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
                <RechartsTooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', borderRadius: 12 }} />
                <Area type="monotone" dataKey="volume" stroke="var(--brand-primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorTrend)" name="Volume" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </motion.div>

        {/* ── 8. Body Weight Timeline ── */}
        <motion.div variants={itemVars} className="card glass">
          <h2 className="analytics-section-title">Body Composition</h2>
          <div style={{ height: 200, width: '100%', marginTop: 'var(--space-4)' }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={weightData}>
                <defs>
                  <linearGradient id="colorWeight" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--brand-primary)" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="var(--brand-primary)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} />
                <YAxis domain={['dataMin - 2', 'dataMax + 2']} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'var(--text-secondary)' }} width={35} />
                <RechartsTooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-primary)', borderRadius: 12 }} />
                <Area type="monotone" dataKey="weight" stroke="var(--brand-primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorWeight)" name="Current Weight" />
                <Line type="monotone" strokeDasharray="5 5" dataKey="target" stroke="var(--text-tertiary)" strokeWidth={2} dot={false} name="Target" />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      {/* ── 9. Summary Digest & Actions ── */}
      <motion.div variants={itemVars} className="card glass" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
        <div>
          <h2 className="analytics-section-title">Training Digest</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 'var(--space-4)', marginTop: 'var(--space-3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-primary)', paddingBottom: 8 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Top Focus</span>
              <span style={{ fontWeight: 600 }}>{mostTrainedMuscle}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-primary)', paddingBottom: 8 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Strongest Lift</span>
              <span style={{ fontWeight: 600 }}>{strongestLift}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-primary)', paddingBottom: 8 }}>
              <span style={{ color: 'var(--text-secondary)' }}>7-Day Consistency</span>
              <span style={{ fontWeight: 600, color: 'var(--brand-success)' }}>{weeklyConsistency}%</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-primary)', paddingBottom: 8 }}>
              <span style={{ color: 'var(--text-secondary)' }}>Total Time</span>
              <span style={{ fontWeight: 600 }}>{(totalMinutes / 60).toFixed(1)} Hours</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={handlePrintPDF}>
            <Download size={16} /> Export PDF Report
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleShareProgress}>
            <Share2 size={16} /> Share Progress
          </button>
          <button type="button" className="btn btn-secondary" onClick={handleGenerateAISummary} disabled={generatingSummary}>
            <Sparkles size={16} /> {generatingSummary ? 'Generating...' : 'Generate AI Summary'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
