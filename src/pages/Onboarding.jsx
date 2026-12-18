import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { ChevronLeft } from 'lucide-react';
import './Onboarding.css';

const STEPS = 7;

export default function Onboarding() {
  const { currentUser } = useAuth();
  const { profile, updateProfile } = useData();
  const navigate = useNavigate();

  const [step, setStep] = useState(profile?.onboardingStep || 1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadStep, setLoadStep] = useState(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const [formData, setFormData] = useState({
    name: profile?.name || currentUser?.displayName || '',
    nickname: profile?.nickname || '',
    age: profile?.age || '',
    gender: profile?.gender || '',
    height: profile?.height || '',
    weight: profile?.weight || '',
    bodyFat: profile?.bodyFat || '',
    activityLevel: profile?.activityLevel || '',
    fitnessGoal: profile?.fitnessGoal || '',
    experience: profile?.experience || '',
    workoutLocation: profile?.workoutLocation || '',
    workoutDays: profile?.daysPerWeek || profile?.workoutDays || 4,
    workoutDuration: profile?.workoutDuration || '',
    diet: profile?.diet || '',
    sleepHours: profile?.sleepHours || '',
    waterIntake: profile?.waterIntake || '',
    dailySteps: profile?.dailySteps || '',
    injuries: profile?.injuries || [],
    medicalConditions: profile?.medicalConditions || '',
  });

  useEffect(() => {
    if (profile && profile.onboardingCompleted) {
      navigate('/dashboard', { replace: true });
    }
  }, [profile, navigate]);

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const toggleInjury = (injury) => {
    setFormData((prev) => {
      const isNone = injury === 'None';
      if (isNone) return { ...prev, injuries: ['None'] };
      
      const withoutNone = prev.injuries.filter(i => i !== 'None');
      if (withoutNone.includes(injury)) {
        return { ...prev, injuries: withoutNone.filter(i => i !== injury) };
      }
      return { ...prev, injuries: [...withoutNone, injury] };
    });
  };

  const handleNext = async () => {
    if (submitting || loading) return;
    setSubmitting(true);
    try {
      if (step < STEPS) {
        const nextStep = step + 1;
        await updateProfile({
          ...formData,
          daysPerWeek: Number(formData.workoutDays) || 4,
          waterGoal: Number(formData.waterIntake) || 3,
          onboardingStep: nextStep
        });
        if (mountedRef.current) setStep(nextStep);
      } else {
        await handleComplete();
      }
    } catch {
      /* error logged in DataContext */
    } finally {
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(step - 1);
  };

  const handleComplete = async () => {
    setLoading(true);
    const loadSequence = [
      'Understanding your body...',
      'Building your workout...',
      'Calculating calories...',
      'Creating nutrition recommendations...',
      'Personalizing your dashboard...'
    ];

    for (let i = 0; i < loadSequence.length; i++) {
      if (!mountedRef.current) return;
      setLoadStep(i);
      await new Promise(r => setTimeout(r, 900));
    }
    if (!mountedRef.current) return;

    await updateProfile({
      ...formData,
      daysPerWeek: Number(formData.workoutDays) || 4,
      waterGoal: Number(formData.waterIntake) || 3,
      onboardingCompleted: true,
      onboardingStep: STEPS,
      createdAt: profile?.createdAt || new Date().toISOString()
    });

    if (mountedRef.current) {
      navigate('/dashboard', { replace: true });
    }
  };

  const isStepValid = () => {
    const ageNum = Number(formData.age);
    const heightNum = Number(formData.height);
    const weightNum = Number(formData.weight);
    const sleepNum = Number(formData.sleepHours);
    const waterNum = Number(formData.waterIntake);
    switch (step) {
      case 2: return Boolean(formData.name?.trim()) && ageNum >= 12 && ageNum <= 100 && Boolean(formData.gender);
      case 3: return heightNum >= 100 && heightNum <= 250 && weightNum >= 25 && weightNum <= 350 && Boolean(formData.activityLevel);
      case 4: return Boolean(formData.fitnessGoal);
      case 5: return Boolean(formData.experience && formData.workoutLocation && formData.workoutDuration);
      case 6: return Boolean(formData.diet) && sleepNum >= 2 && sleepNum <= 16 && waterNum >= 0.5 && waterNum <= 12;
      case 7: return formData.injuries.length > 0;
      default: return true;
    }
  };

  const slideVariants = {
    initial: { x: 50, opacity: 0 },
    animate: { x: 0, opacity: 1 },
    exit: { x: -50, opacity: 0 }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <motion.div key={1} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            {currentUser?.photoURL && <img src={currentUser.photoURL} alt="Profile" className="ob-profile-photo" />}
            <h1 className="onboarding-title">👋 Welcome, {currentUser?.displayName?.split(' ')[0] || 'Athlete'}</h1>
            <p className="onboarding-subtitle">We're going to build your personal AI fitness coach.</p>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 40, color: 'var(--text-secondary)' }}>
              <div style={{ background: 'var(--bg-secondary)', padding: '12px 20px', borderRadius: 100, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                ⏱ Takes less than 1 minute
              </div>
            </div>
          </motion.div>
        );

      case 2:
        return (
          <motion.div key={2} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            <h1 className="onboarding-title">Personal Details</h1>
            <p className="onboarding-subtitle">Let's get to know you better.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div>
                <label className="ob-label">Full Name</label>
                <input className="ob-input" value={formData.name} onChange={e => handleChange('name', e.target.value)} placeholder="John Doe" />
              </div>
              <div>
                <label className="ob-label">Nickname (Optional)</label>
                <input className="ob-input" value={formData.nickname} onChange={e => handleChange('nickname', e.target.value)} placeholder="Johnny" />
              </div>
              <div>
                <label className="ob-label">Age</label>
                <input className="ob-input" type="number" value={formData.age} onChange={e => handleChange('age', e.target.value)} placeholder="25" />
              </div>
              <div>
                <label className="ob-label">Gender</label>
                <div className="ob-card-grid">
                  {[
                    { id: 'Male', emoji: '👨' },
                    { id: 'Female', emoji: '👩' },
                    { id: 'Other', emoji: '🌈' },
                  ].map(g => (
                    <div key={g.id} className={`ob-card ${formData.gender === g.id ? 'selected' : ''}`} onClick={() => handleChange('gender', g.id)}>
                      <span className="ob-card-emoji">{g.emoji}</span>
                      <span className="ob-card-title">{g.id}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        );

      case 3:
        return (
          <motion.div key={3} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            <h1 className="onboarding-title">Body Metrics</h1>
            <p className="onboarding-subtitle">This helps us calculate your calories and macros.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="ob-label">Height (cm)</label>
                  <input className="ob-input" type="number" value={formData.height} onChange={e => handleChange('height', e.target.value)} placeholder="175" />
                </div>
                <div>
                  <label className="ob-label">Weight (kg)</label>
                  <input className="ob-input" type="number" value={formData.weight} onChange={e => handleChange('weight', e.target.value)} placeholder="70" />
                </div>
              </div>
              <div>
                <label className="ob-label">Body Fat % (Optional)</label>
                <input className="ob-input" type="number" value={formData.bodyFat} onChange={e => handleChange('bodyFat', e.target.value)} placeholder="15" />
              </div>
              <div>
                <label className="ob-label">Activity Level</label>
                <div className="ob-card-grid">
                  {[
                    { id: 'Sedentary', desc: 'Little or no exercise' },
                    { id: 'Lightly Active', desc: '1-3 days/week' },
                    { id: 'Moderately Active', desc: '3-5 days/week' },
                    { id: 'Very Active', desc: '6-7 days/week' },
                  ].map(a => (
                    <div key={a.id} className={`ob-card ${formData.activityLevel === a.id ? 'selected' : ''}`} onClick={() => handleChange('activityLevel', a.id)}>
                      <div style={{ flex: 1 }}>
                        <div className="ob-card-title">{a.id}</div>
                        <div className="ob-card-subtitle">{a.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        );

      case 4:
        return (
          <motion.div key={4} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            <h1 className="onboarding-title">Fitness Goal</h1>
            <p className="onboarding-subtitle">What are we trying to achieve?</p>
            
            <div className="ob-card-grid cols-2">
              {[
                { id: 'Build Muscle', emoji: '🏋️' },
                { id: 'Lose Fat', emoji: '🔥' },
                { id: 'Maintain Weight', emoji: '⚖️' },
                { id: 'Build Strength', emoji: '💪' },
                { id: 'Improve Endurance', emoji: '🏃' },
                { id: 'Improve Overall Health', emoji: '❤️' },
                { id: 'Body Recomposition', emoji: '✨' },
              ].map(g => (
                <div key={g.id} className={`ob-card vertical ${formData.fitnessGoal === g.id ? 'selected' : ''}`} onClick={() => handleChange('fitnessGoal', g.id)}>
                  <span className="ob-card-emoji">{g.emoji}</span>
                  <span className="ob-card-title">{g.id}</span>
                </div>
              ))}
            </div>
          </motion.div>
        );

      case 5:
        return (
          <motion.div key={5} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            <h1 className="onboarding-title">Workout Preferences</h1>
            <p className="onboarding-subtitle">How do you like to train?</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div>
                <label className="ob-label">Training Experience</label>
                <div className="ob-card-grid cols-2">
                  {['🌱 Beginner', '🏋️ Intermediate', '🔥 Advanced'].map(e => {
                    const val = e.split(' ')[1];
                    return (
                      <div key={val} className={`ob-card vertical ${formData.experience === val ? 'selected' : ''}`} onClick={() => handleChange('experience', val)}>
                        <span className="ob-card-emoji">{e.split(' ')[0]}</span>
                        <span className="ob-card-title">{val}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="ob-label">Workout Location</label>
                <div className="ob-card-grid cols-2">
                  {['🏢 Gym', '🏠 Home', '🌍 Both'].map(l => {
                    const val = l.split(' ')[1];
                    return (
                      <div key={val} className={`ob-card vertical ${formData.workoutLocation === val ? 'selected' : ''}`} onClick={() => handleChange('workoutLocation', val)}>
                        <span className="ob-card-emoji">{l.split(' ')[0]}</span>
                        <span className="ob-card-title">{val}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div>
                <label className="ob-label">Workout Days / Week</label>
                <div className="ob-slider-container">
                  <div className="ob-slider-value">{formData.workoutDays}</div>
                  <input type="range" min="2" max="7" value={formData.workoutDays} onChange={e => handleChange('workoutDays', parseInt(e.target.value))} className="ob-slider" />
                </div>
              </div>

              <div>
                <label className="ob-label">Preferred Duration (mins)</label>
                <div className="ob-chips-grid">
                  {['20', '40', '60', '90+'].map(d => (
                    <div key={d} className={`ob-chip ${formData.workoutDuration === d ? 'selected' : ''}`} onClick={() => handleChange('workoutDuration', d)}>
                      {d}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        );

      case 6:
        return (
          <motion.div key={6} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            <h1 className="onboarding-title">Lifestyle & Nutrition</h1>
            <p className="onboarding-subtitle">Habits that fuel your body.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div>
                <label className="ob-label">Diet Type</label>
                <div className="ob-card-grid cols-2">
                  {[
                    { id: 'Vegetarian', emoji: '🥦' },
                    { id: 'Eggetarian', emoji: '🥚' },
                    { id: 'Non-Vegetarian', emoji: '🍗' },
                    { id: 'Vegan', emoji: '🌱' },
                  ].map(d => (
                    <div key={d.id} className={`ob-card vertical ${formData.diet === d.id ? 'selected' : ''}`} onClick={() => handleChange('diet', d.id)}>
                      <span className="ob-card-emoji">{d.emoji}</span>
                      <span className="ob-card-title">{d.id}</span>
                    </div>
                  ))}
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label className="ob-label">Avg Sleep (hrs)</label>
                  <input className="ob-input" type="number" value={formData.sleepHours} onChange={e => handleChange('sleepHours', e.target.value)} placeholder="7" />
                </div>
                <div>
                  <label className="ob-label">Water Intake (L)</label>
                  <input className="ob-input" type="number" value={formData.waterIntake} onChange={e => handleChange('waterIntake', e.target.value)} placeholder="2.5" />
                </div>
              </div>

              <div>
                <label className="ob-label">Daily Steps Goal (Optional)</label>
                <input className="ob-input" type="number" value={formData.dailySteps} onChange={e => handleChange('dailySteps', e.target.value)} placeholder="10000" />
              </div>
            </div>
          </motion.div>
        );

      case 7:
        return (
          <motion.div key={7} className="ob-step" variants={slideVariants} initial="initial" animate="animate" exit="exit">
            <h1 className="onboarding-title">Health & Safety</h1>
            <p className="onboarding-subtitle">Your safety is our priority.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
              <div>
                <label className="ob-label">Any Injuries?</label>
                <div className="ob-chips-grid">
                  {['Shoulder', 'Knee', 'Lower Back', 'Neck', 'Wrist', 'Ankle', 'None'].map(i => (
                    <div key={i} className={`ob-chip ${formData.injuries.includes(i) ? 'selected' : ''}`} onClick={() => toggleInjury(i)}>
                      {i}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="ob-label">Medical Conditions (Optional)</label>
                <textarea 
                  className="ob-input" 
                  style={{ minHeight: 120, resize: 'none' }}
                  value={formData.medicalConditions} 
                  onChange={e => handleChange('medicalConditions', e.target.value)} 
                  placeholder="E.g., Asthma, Hypertension..." 
                />
              </div>
            </div>
          </motion.div>
        );
      
      default: return null;
    }
  };

  if (loading) {
    const loadingIcons = ['🧠', '🏋️', '🥗', '🍎', '📈'];
    const loadSequence = [
      "Understanding your body...",
      "Building your workout...",
      "Calculating calories...",
      "Creating nutrition recommendations...",
      "Personalizing your dashboard..."
    ];

    return (
      <div className="onboarding-page" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <AnimatePresence mode="wait">
          <motion.div 
            key={loadStep}
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            className="ob-loading-container"
          >
            <div className="ob-loading-icon">{loadingIcons[loadStep]}</div>
            <div className="ob-loading-text">{loadSequence[loadStep]}</div>
          </motion.div>
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="onboarding-page">
      <div className="onboarding-header">
        {step > 1 ? (
          <button className="onboarding-back-btn" onClick={handleBack}>
            <ChevronLeft size={24} />
          </button>
        ) : <div style={{ width: 40 }} />}
        
        <div className="onboarding-progress-container">
          <div className="onboarding-progress-text">Step {step} of {STEPS}</div>
          <div className="onboarding-progress-bar-bg">
            <div className="onboarding-progress-bar-fill" style={{ width: `${(step / STEPS) * 100}%` }} />
          </div>
        </div>
        
        <div style={{ width: 40 }} />
      </div>

      <div className="onboarding-content-area">
        <AnimatePresence mode="wait">
          {renderStep()}
        </AnimatePresence>
      </div>

      <div className="onboarding-bottom-bar">
        <button 
          type="button"
          className="onboarding-btn" 
          onClick={handleNext}
          disabled={!isStepValid() || submitting}
        >
          {submitting ? 'Saving...' : step === 1 ? "Let's Go" : step === STEPS ? "✨ Generate My Fitness Plan" : "Continue"}
        </button>
      </div>
    </div>
  );
}
