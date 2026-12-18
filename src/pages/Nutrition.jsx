import { useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { calculateBMR, calculateTDEE, calculateMacros } from '../data/nutritionData';
import { analyzeFoodAI, chatWithCoachAI, generateMealPlanAI } from '../services/aiService';
import { getLocalDateKey } from '../services/IntelligenceEngine';
import {
  Camera, Upload, Sparkles, Droplet, Beef, Wheat, Flame,
  CheckCircle2, X, MessageCircle, Send
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { SpotlightCard, AnimatedNumber } from '../components/MotionPrimitives';
import './Nutrition.css';

const PHASES = [
  { key: 'Fat Loss', label: '🔥 Cut', desc: '−500 kcal' },
  { key: 'General Fitness', label: '⚡ Maintain', desc: '0 kcal' },
  { key: 'Muscle Gain', label: '💪 Bulk', desc: '+300 kcal' },
];

export default function Nutrition() {
  const { currentUser } = useAuth();
  const { profile, nutritionLogs, addNutritionLog } = useData();
  const cameraInputRef = useRef(null);
  const uploadInputRef = useRef(null);

  const [phaseToggle, setPhaseToggle] = useState('Muscle Gain');
  const [hostelMode, setHostelMode] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scannedFood, setScannedFood] = useState(null);
  const [scanConfidence, setScanConfidence] = useState(0);
  const [statusError, setStatusError] = useState('');
  const [statusNote, setStatusNote] = useState('');

  const waterStorageKey = `fitlife-water-ml-${currentUser?.uid || 'guest'}`;
  const todayStr = getLocalDateKey();

  const [localWaterMl, setLocalWaterMl] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(waterStorageKey) || '{}');
      return saved.date === todayStr ? (Number(saved.ml) || 0) : 0;
    } catch {
      return 0;
    }
  });

  const [chatOpen, setChatOpen] = useState(false);
  const [chatMsg, setChatMsg] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatHistory, setChatHistory] = useState([
    { role: 'ai', text: "Hey! I'm your AI Nutritionist. Ask me about meals, protein, or macro swaps." }
  ]);
  const [isGeneratingMeal, setIsGeneratingMeal] = useState(false);
  const [generatedMealPlan, setGeneratedMealPlan] = useState(null);
  const [mealReasoning, setMealReasoning] = useState(null);

  const todaysLogs = (nutritionLogs || []).filter(log => getLocalDateKey(log.date) === todayStr);

  const loggedWaterMl = todaysLogs.reduce((sum, log) => sum + ((Number(log.water) || 0) * 1000), 0);
  const waterAmount = Math.max(localWaterMl, loggedWaterMl);

  const intake = todaysLogs.reduce((acc, log) => ({
    calories: acc.calories + (Number(log.calories) || 0),
    protein: acc.protein + (Number(log.protein) || 0),
    carbs: acc.carbs + (Number(log.carbs) || 0),
    fat: acc.fat + (Number(log.fat) || 0)
  }), { calories: 0, protein: 0, carbs: 0, fat: 0 });

  const bmr = calculateBMR(profile?.weight || 75, profile?.height || 178, profile?.age || 28, profile?.gender || 'Male');
  const activityKey = (profile?.activityLevel || '').toLowerCase().includes('very')
    ? 'active'
    : (profile?.activityLevel || '').toLowerCase().includes('light')
      ? 'light'
      : 'moderate';
  const tdee = calculateTDEE(bmr, activityKey);

  let calorieTarget = Math.max(1200, Math.round(tdee));
  if (phaseToggle === 'Fat Loss') calorieTarget = Math.max(1200, calorieTarget - 500);
  if (phaseToggle === 'Muscle Gain') calorieTarget += 300;

  const macros = calculateMacros(calorieTarget, phaseToggle, profile?.weight || 75);
  const waterGoal = Math.max(1000, (Number(profile?.waterGoal) || 4) * 1000);

  const handleAddWater = async (deltaMl) => {
    const next = Math.max(0, waterAmount + deltaMl);
    setLocalWaterMl(next);
    try {
      localStorage.setItem(waterStorageKey, JSON.stringify({ date: todayStr, ml: next }));
    } catch { /* ignore */ }
    if (deltaMl > 0 && addNutritionLog) {
      addNutritionLog({
        mealName: `Hydration (+${deltaMl}ml)`,
        calories: 0,
        protein: 0,
        carbs: 0,
        fat: 0,
        water: deltaMl / 1000,
        date: new Date().toISOString()
      }).catch(() => {});
    }
  };

  const handleGenerateMealPlan = async () => {
    setIsGeneratingMeal(true);
    setStatusError('');
    try {
      const result = await generateMealPlanAI(macros, { ...profile, hostelMode });
      setGeneratedMealPlan(result.meals || []);
      setMealReasoning(result.reasoning || '');
    } catch (err) {
      console.error(err);
      setStatusError(err?.message || 'Failed to generate AI meal plan.');
    } finally {
      setIsGeneratingMeal(false);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsScanning(true);
    setScannedFood(null);
    setStatusError('');

    try {
      const result = await analyzeFoodAI(file);
      if (result && Array.isArray(result.items)) {
        setScannedFood(result.items);
        setScanConfidence(result.confidence || 95);
      } else {
        setScannedFood([]);
      }
    } catch (err) {
      console.error(err);
      setStatusError(err?.message || 'Failed to analyze food image. Check your Gemini API key and network.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleAddScanned = async () => {
    if (!scannedFood || scannedFood.length === 0) return;

    let addedCals = 0;
    let addedProtein = 0;
    let addedCarbs = 0;
    let addedFat = 0;

    scannedFood.forEach(item => {
      addedCals += (Number(item.cals) || 0);
      addedProtein += (Number(item.protein) || 0);
      addedCarbs += (Number(item.carbs) || 0);
      addedFat += (Number(item.fat) || 0);
    });

    try {
      await addNutritionLog({
        mealName: scannedFood.map(f => f.name).join(', '),
        calories: addedCals,
        protein: addedProtein,
        carbs: addedCarbs,
        fat: addedFat,
        date: new Date().toISOString()
      });
      setScannedFood(null);
      setStatusNote('Meal added to today’s log.');
    } catch {
      setStatusError('Could not save meal log.');
    }
  };

  const handleQuickLogSuggestion = async (item) => {
    setStatusError('');
    try {
      await addNutritionLog({
        mealName: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs || 0,
        fat: item.fat || 0,
        date: new Date().toISOString()
      });
      setStatusNote(`Logged ${item.name} (+${item.protein}g protein).`);
    } catch {
      setStatusError('Could not log suggested item.');
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    const text = chatMsg.trim();
    if (!text || chatLoading) return;

    const nextHistory = [...chatHistory, { role: 'user', text }];
    setChatHistory(nextHistory);
    setChatMsg('');
    setChatLoading(true);

    try {
      const apiMessages = nextHistory.map(m => ({
        role: m.role === 'ai' ? 'assistant' : 'user',
        content: m.text
      }));
      const reply = await chatWithCoachAI(apiMessages, {
        ...profile,
        nutritionContext: `Phase: ${phaseToggle}, Hostel Mode: ${hostelMode}, Today intake: ${intake.calories}/${calorieTarget} kcal, ${intake.protein}/${macros.protein}g protein.`
      });
      setChatHistory(prev => [...prev, { role: 'ai', text: reply }]);
    } catch {
      setChatHistory(prev => [
        ...prev,
        {
          role: 'ai',
          text: `Focus on hitting ${Math.max(0, macros.protein - intake.protein)}g more protein today with ${hostelMode ? 'eggs, paneer, or soya chunks' : 'chicken breast, Greek yogurt, or whey'}.`
        }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const remainingProtein = Math.max(0, macros.protein - intake.protein);
  const suggestions = hostelMode
    ? [
        { emoji: '🥚', name: 'Boiled Eggs (4)', protein: 28, calories: 300, carbs: 2, fat: 20 },
        { emoji: '🥛', name: 'Milk (500ml)', protein: 17, calories: 310, carbs: 24, fat: 16 },
        { emoji: '🥜', name: 'Peanut Butter (2 tbsp)', protein: 14, calories: 380, carbs: 12, fat: 30 },
        { emoji: '🧀', name: 'Paneer (100g)', protein: 18, calories: 290, carbs: 4, fat: 22 }
      ]
    : [
        { emoji: '🍗', name: 'Chicken Breast (180g)', protein: 38, calories: 280, carbs: 0, fat: 6 },
        { emoji: '🐟', name: 'Salmon Fillet', protein: 26, calories: 310, carbs: 0, fat: 21 },
        { emoji: '🥩', name: 'Lean Beef (150g)', protein: 32, calories: 340, carbs: 0, fat: 20 },
        { emoji: '🧀', name: 'Paneer (100g)', protein: 18, calories: 290, carbs: 4, fat: 22 }
      ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.08 } }
  };
  const itemVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0 }
  };

  const mealLogsOnly = todaysLogs.filter(l => (Number(l.calories) || 0) > 0 || (Number(l.protein) || 0) > 0);

  return (
    <motion.div
      className="nutrition-page-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── Top Header & Toggles ── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 32, margin: 0 }}>Nutrition</h1>
          <p style={{ color: 'var(--text-secondary)', margin: 0 }}>Your diet &amp; macro companion</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--bg-card)', padding: '6px 12px', borderRadius: 20, border: '1px solid var(--border-primary)' }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Hostel Mode</span>
          <label className="nutri-toggle">
            <input type="checkbox" checked={hostelMode} onChange={e => setHostelMode(e.target.checked)} aria-label="Toggle Hostel Mode" />
            <span className="nutri-toggle-slider"></span>
          </label>
        </div>
      </div>

      {statusError && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
          {statusError}
        </div>
      )}
      {statusNote && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(48,209,88,0.1)', border: '1px solid rgba(48,209,88,0.3)', color: 'var(--brand-success)', fontSize: 13 }}>
          {statusNote}
        </div>
      )}

      <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none', paddingBottom: 4 }}>
        {PHASES.map(p => (
          <button
            key={p.key}
            type="button"
            className={`btn ${phaseToggle === p.key ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setPhaseToggle(p.key)}
            style={{ flex: 1, minWidth: 100, borderRadius: 20 }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* ── Hero: Today's Intake ── */}
      <SpotlightCard variants={itemVariants} className="nutri-hero">
        <div className="nutri-hero-header">
          <h2 style={{ margin: 0, fontSize: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
            Today&apos;s Intake
          </h2>
          <span className="nutri-goal-badge">{phaseToggle}</span>
        </div>

        <div className="nutri-bars-container">
          <div className="nutri-bar-group">
            <div className="nutri-bar-labels">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Flame size={14} color="var(--brand-danger)" /> Calories</span>
              <span><span className="nutri-bar-value"><AnimatedNumber value={intake.calories} /></span> / {calorieTarget} kcal</span>
            </div>
            <div className="nutri-bar-bg"><motion.div className="nutri-bar-fill progress-bar-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((intake.calories / Math.max(1, calorieTarget)) * 100, 100)}%` }} transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }} style={{ background: 'var(--brand-danger)' }} /></div>
          </div>

          <div className="nutri-bar-group">
            <div className="nutri-bar-labels">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Beef size={14} color="var(--brand-primary)" /> Protein</span>
              <span><span className="nutri-bar-value"><AnimatedNumber value={intake.protein} suffix="g" /></span> / {macros.protein}g</span>
            </div>
            <div className="nutri-bar-bg"><motion.div className="nutri-bar-fill progress-bar-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((intake.protein / Math.max(1, macros.protein)) * 100, 100)}%` }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} style={{ background: 'var(--brand-primary)' }} /></div>
          </div>

          <div className="nutri-bar-group">
            <div className="nutri-bar-labels">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><Wheat size={14} color="var(--brand-warning)" /> Carbs</span>
              <span><span className="nutri-bar-value"><AnimatedNumber value={intake.carbs} suffix="g" /></span> / {macros.carbs}g</span>
            </div>
            <div className="nutri-bar-bg"><motion.div className="nutri-bar-fill progress-bar-fill" initial={{ width: 0 }} animate={{ width: `${Math.min((intake.carbs / Math.max(1, macros.carbs)) * 100, 100)}%` }} transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }} style={{ background: 'var(--brand-warning)' }} /></div>
          </div>
        </div>
      </SpotlightCard>

      {/* ── Photo Food Analyzer ── */}
      <motion.div variants={itemVariants} className="nutri-scanner">
        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={cameraInputRef}
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <input
          type="file"
          accept="image/*"
          ref={uploadInputRef}
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
          <Sparkles size={24} color="var(--brand-primary)" />
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>AI Food Scanner</h2>
        </div>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>Take a picture of your meal and let AI calculate the macros.</p>

        <div className="nutri-scan-area" style={{ position: 'relative' }}>
          {isScanning ? (
            <>
              <div className="scan-line"></div>
              <Camera size={48} color="var(--brand-primary)" style={{ opacity: 0.5 }} />
              <div style={{ fontWeight: 600, color: 'var(--brand-primary)' }}>Analyzing image...</div>
            </>
          ) : scannedFood ? (
            <div style={{ width: '100%', textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <span style={{ color: 'var(--brand-success)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}><CheckCircle2 size={16} /> {scanConfidence}% Match Confidence</span>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setScannedFood(null)}>Retake</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {scannedFood.map((f, i) => (
                  <div key={i} style={{ background: 'var(--bg-secondary)', padding: 12, borderRadius: 12, display: 'flex', justifyContent: 'space-between' }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{f.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Estimated: {f.weight}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, color: 'var(--brand-primary)' }}>{f.protein}g P</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{f.cals} kcal</div>
                    </div>
                  </div>
                ))}
              </div>
              <button type="button" className="btn btn-primary w-full" style={{ marginTop: 16 }} onClick={handleAddScanned}>Add to Today</button>
            </div>
          ) : (
            <>
              <Camera size={48} color="var(--text-tertiary)" />
              <div className="nutri-scan-btns">
                <button type="button" className="nutri-btn-camera" onClick={() => cameraInputRef.current?.click()}><Camera size={18} /> Take Picture</button>
                <button type="button" className="nutri-btn-upload" onClick={() => uploadInputRef.current?.click()}><Upload size={18} /> Upload</button>
              </div>
            </>
          )}
        </div>
      </motion.div>

      {/* ── Two Column Layout ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 'var(--space-6)' }}>
        {/* Left Col: Water Tracker & Insights */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <motion.div variants={itemVariants} className="nutri-water-card">
            <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}><Droplet color="#38bdf8" /> Hydration</h3>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14 }}>{(waterAmount / 1000).toFixed(2)}L / {(waterGoal / 1000).toFixed(1)}L</p>

            <div className="nutri-bottle">
              <div className="nutri-water-fill" style={{ height: `${Math.min((waterAmount / waterGoal) * 100, 100)}%` }} />
            </div>

            <div className="nutri-water-btns" style={{ flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="nutri-water-btn" onClick={() => handleAddWater(-250)}>-250ml</button>
              <button type="button" className="nutri-water-btn" onClick={() => handleAddWater(250)}>+250ml</button>
              <button type="button" className="nutri-water-btn" onClick={() => handleAddWater(500)}>+500ml</button>
              <button type="button" className="nutri-water-btn" onClick={() => handleAddWater(1000)}>+1L</button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants}>
            <h3 style={{ fontSize: 18, marginBottom: 16 }}><Sparkles size={18} color="var(--brand-primary)" style={{ verticalAlign: 'text-bottom' }} /> Daily Insights</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-secondary)', padding: 16, borderRadius: 16 }}>
                <div style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: 4 }}>
                  {remainingProtein > 0 ? `You need ${remainingProtein}g more protein` : 'Daily protein target hit!'}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {remainingProtein > 0
                    ? 'Have a protein shake, Greek yogurt, or chicken breast to close the gap.'
                    : 'Great job fueling muscle recovery today.'}
                </div>
              </div>
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-primary)', padding: 16, borderRadius: 16 }}>
                <div style={{ fontWeight: 700, color: waterAmount >= waterGoal ? 'var(--brand-success)' : 'var(--brand-warning)', marginBottom: 4 }}>
                  {waterAmount >= waterGoal ? 'Hydration Goal Complete' : 'Stay Hydrated'}
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                  {waterAmount >= waterGoal
                    ? 'Optimal fluid balance supports training performance.'
                    : `Drink ${((waterGoal - waterAmount) / 1000).toFixed(1)}L more water today.`}
                </div>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Right Col: Timeline & Body Impact */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
          <motion.div variants={itemVariants}>
            <h3 style={{ fontSize: 18, marginBottom: 16 }}>Meal Timeline</h3>
            <div className="nutri-timeline">
              {mealLogsOnly.length === 0 ? (
                <div style={{ color: 'var(--text-tertiary)', textAlign: 'center', padding: 20 }}>No meals logged today.</div>
              ) : (
                mealLogsOnly.map((log, i) => (
                  <div key={log.id || i} className="nutri-meal-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <div className="nutri-meal-thumb">🍽️</div>
                      <div>
                        <div style={{ fontWeight: 700 }}>{log.mealName || 'Meal'}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(log.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700 }}>{log.calories} kcal</div>
                      <div style={{ fontSize: 12, color: 'var(--brand-primary)' }}>{log.protein}g P</div>
                    </div>
                  </div>
                ))
              )}
              <button
                type="button"
                className="nutri-meal-card"
                style={{ borderStyle: 'dashed', background: 'transparent', width: '100%', textAlign: 'left', cursor: 'pointer' }}
                onClick={() => uploadInputRef.current?.click()}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div className="nutri-meal-thumb" style={{ background: 'var(--bg-tertiary)' }}>+</div>
                  <div style={{ fontWeight: 600, color: 'var(--text-tertiary)' }}>Log Meal with AI</div>
                </div>
              </button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants}>
            <h3 style={{ fontSize: 18, marginBottom: 16 }}>Body Impact</h3>
            <div className="card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <span style={{ fontWeight: 600 }}>Protein Readiness</span>
                <span style={{ color: remainingProtein === 0 ? 'var(--brand-success)' : 'var(--brand-warning)', fontWeight: 700 }}>
                  {remainingProtein === 0 ? 'Optimal' : `${Math.round((intake.protein / Math.max(1, macros.protein)) * 100)}%`}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
                <span style={{ fontWeight: 600 }}>Calorie Balance</span>
                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{intake.calories} / {calorieTarget} kcal</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 600 }}>Hydration</span>
                <span style={{ color: waterAmount >= waterGoal ? 'var(--brand-success)' : 'var(--text-secondary)', fontWeight: 600 }}>
                  {Math.round((waterAmount / waterGoal) * 100)}%
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* ── Smart Suggestions (Horizontal) ── */}
      <motion.div variants={itemVariants} style={{ marginTop: 'var(--space-6)' }}>
        <h3 style={{ fontSize: 18, marginBottom: 16 }}>Smart Suggestions</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: -10, marginBottom: 16 }}>
          {hostelMode ? 'Tap any hostel-friendly option to log it directly.' : 'Tap any high-protein option to log it directly.'}
        </p>
        <div className="nutri-scroll-row">
          {suggestions.map(item => (
            <button
              key={item.name}
              type="button"
              className="nutri-food-card"
              style={{ textAlign: 'left', color: 'var(--text-primary)' }}
              onClick={() => handleQuickLogSuggestion(item)}
            >
              <div style={{ fontSize: 32, marginBottom: 8 }}>{item.emoji}</div>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{item.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{item.protein}g P · {item.calories} kcal</div>
            </button>
          ))}
        </div>
      </motion.div>

      {/* ── AI Meal Plan Generator ── */}
      <motion.div variants={itemVariants} style={{ marginTop: 'var(--space-6)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <h3 style={{ fontSize: 18, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Sparkles size={20} color="var(--brand-primary)" /> Personalized Meal Plan
        </h3>

        {!generatedMealPlan && (
          <div className="card glass-premium" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 'var(--space-4)' }}>
              Generate a full day of meals tailored to your {phaseToggle} goal, macros, and diet preferences.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleGenerateMealPlan} disabled={isGeneratingMeal}>
              {isGeneratingMeal ? 'Generating...' : 'Generate Meal Plan with AI'}
            </button>
          </div>
        )}

        {generatedMealPlan && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
            {mealReasoning && (
              <div className="card glass-premium" style={{ padding: 'var(--space-4)', background: 'var(--bg-secondary)', border: '1px solid var(--border-secondary)', color: 'var(--text-primary)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontWeight: 700, fontSize: 16 }}>
                  <Sparkles size={20} color="var(--brand-primary)" /> Why this plan?
                </div>
                <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, color: 'var(--text-secondary)' }}>
                  {mealReasoning}
                </p>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              {generatedMealPlan.map((meal, idx) => (
                <div key={idx} className="card glass-premium" style={{ padding: 'var(--space-4)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--border-primary)', paddingBottom: 8, marginBottom: 12 }}>
                    <h4 style={{ margin: 0, fontWeight: 700 }}>{meal.name}</h4>
                    <span style={{ fontWeight: 700, color: 'var(--brand-primary)' }}>{meal.totalCalories} kcal</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', display: 'flex', gap: 12, marginBottom: 12 }}>
                    <span>P: <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{meal.totalProtein}g</span></span>
                    <span>C: <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{meal.carbs}g</span></span>
                    <span>F: <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{meal.fat}g</span></span>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 14, color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {(meal.items || []).map((item, i) => (
                      <li key={i}>
                        <span style={{ color: 'var(--text-primary)' }}>{item.name}</span>
                        <span style={{ opacity: 0.7, marginLeft: 8 }}>({item.calories} kcal, {item.protein}g P)</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-secondary w-full" onClick={handleGenerateMealPlan} disabled={isGeneratingMeal}>
              {isGeneratingMeal ? 'Regenerating...' : 'Regenerate Plan'}
            </button>
          </div>
        )}
      </motion.div>

      {/* ── AI Chat FAB (Positioned left of WorkoutTimer so they never overlap) ── */}
      <button type="button" className="nutri-ai-fab" aria-label="Toggle AI Nutrition Chat" onClick={() => setChatOpen(!chatOpen)}>
        {chatOpen ? <X size={26} /> : <MessageCircle size={26} />}
      </button>

      <AnimatePresence>
        {chatOpen && (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.94 }}
            className="nutri-chat-window"
          >
            <div className="nutri-chat-header">
              <Sparkles size={18} color="var(--brand-primary)" /> AI Nutrition Coach
            </div>
            <div className="nutri-chat-body">
              {chatHistory.map((msg, i) => (
                <div key={i} style={{
                  background: msg.role === 'ai' ? 'var(--bg-tertiary)' : 'var(--brand-primary)',
                  color: msg.role === 'ai' ? 'var(--text-primary)' : 'var(--brand-on-primary)',
                  padding: '10px 14px',
                  borderRadius: 16,
                  alignSelf: msg.role === 'ai' ? 'flex-start' : 'flex-end',
                  maxWidth: '85%',
                  fontSize: 14,
                  lineHeight: 1.4
                }}>
                  {msg.text}
                </div>
              ))}
            </div>
            <form className="nutri-chat-input-area" onSubmit={handleSendChat}>
              <input
                className="input"
                style={{ flex: 1, borderRadius: 20 }}
                placeholder="Ask about meals..."
                value={chatMsg}
                onChange={e => setChatMsg(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-icon" disabled={chatLoading} aria-label="Send nutrition question"><Send size={18} /></button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
