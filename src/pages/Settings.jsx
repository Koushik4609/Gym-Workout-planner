import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  User, Shield, Bell, Zap, Palette, Link as LinkIcon, Download,
  Monitor, Activity, Goal,
  Clock, Heart, AlertTriangle, CheckCircle, RefreshCw, Loader
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { useTheme } from '../contexts/ThemeContext';
import { deleteAllUserData } from '../services/firestoreService';
import { SlidingTabs } from '../components/MotionPrimitives';
import './Settings.css';

/* ── Accessible Animated Switch ── */
const CustomSwitch = ({ isOn, onToggle, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={!!isOn}
    aria-label={label || 'Toggle setting'}
    className={`custom-switch ${isOn ? 'on' : 'off'}`}
    onClick={onToggle}
  >
    <motion.div
      className="custom-switch-handle"
      layout
      transition={{ type: 'spring', stiffness: 700, damping: 30 }}
      style={{ marginLeft: isOn ? '20px' : '0px' }}
    />
  </button>
);

function SettingsRow({ title, desc, children, dangerous = false }) {
  return (
    <div style={{
      padding: 'var(--space-4)',
      borderBottom: '1px solid var(--border-primary)',
      transition: 'background 0.2s'
    }}>
      <div style={{ marginBottom: children ? 10 : 0 }}>
        <div style={{ fontWeight: 600, fontSize: 14, color: dangerous ? 'var(--brand-danger)' : 'var(--text-primary)' }}>{title}</div>
        {desc && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.4 }}>{desc}</div>}
      </div>
      {children && <div style={{ marginTop: 4 }}>{children}</div>}
    </div>
  );
}

function SwitchRow({ title, desc, isOn, onToggle }) {
  return (
    <div style={{
      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      padding: 'var(--space-4)', borderBottom: '1px solid var(--border-primary)'
    }}>
      <div style={{ flex: 1, paddingRight: 16 }}>
        <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--text-primary)' }}>{title}</div>
        {desc && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2, lineHeight: 1.4 }}>{desc}</div>}
      </div>
      <CustomSwitch isOn={isOn} onToggle={onToggle} label={title} />
    </div>
  );
}

export default function Settings() {
  const navigate = useNavigate();
  const { currentUser, resetPassword, deleteUserAccount } = useAuth();
  const { profile, updateProfile, clearWorkouts, factoryReset, workouts } = useData();
  const { themeMode, setThemeMode } = useTheme();

  const [showDangerModal, setShowDangerModal] = useState(false);
  const [dangerAction, setDangerAction] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [activeTab, setActiveTab] = useState('Account');
  const [draftOverrides, setDraftOverrides] = useState({});
  const [statusNotice, setStatusNotice] = useState('');

  useEffect(() => {
    if (!showDangerModal) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isDeleting) setShowDangerModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showDangerModal, isDeleting]);

  const baseSettings = {
    name: profile?.name || currentUser?.displayName || 'Athlete',
    email: profile?.email || currentUser?.email || '',
    aiPersonality: profile?.aiPersonality || 'Motivational',
    workoutDifficulty: profile?.workoutDifficulty || 'Intermediate',
    workoutDuration: Number(profile?.workoutDuration) || 45,
    daysPerWeek: profile?.daysPerWeek || profile?.workoutDays || 4,
    recoverySensitivity: profile?.recoverySensitivity ?? 50,
    aiStrength: profile?.aiStrength ?? 80,
    notifWorkoutReminders: profile?.notifWorkoutReminders ?? true,
    notifDailyTips: profile?.notifDailyTips ?? true,
    notifNutrition: profile?.notifNutrition ?? false,
    notifProgress: profile?.notifProgress ?? true,
    notifAchievements: profile?.notifAchievements ?? true,
    notifEmail: profile?.notifEmail ?? false,
    notifPush: profile?.notifPush ?? true,
    notifWeeklySummary: profile?.notifWeeklySummary ?? true,
    theme: themeMode || 'Dark Mode',
    accentColor: (profile?.accentTheme === 'v2' && profile?.accentColor) ? profile.accentColor : '#FFFFFF',
    compactLayout: profile?.compactLayout || false,
    reducedMotion: profile?.reducedMotion || false,
    twoFactorAuth: profile?.twoFactorAuth ?? true,
    weightUnit: profile?.weightUnit || 'Kg',
    heightUnit: profile?.heightUnit || 'Cm',
    waterGoal: profile?.waterGoal || profile?.waterIntake || 3,
    calorieGoal: profile?.calorieGoal || 2500,
    appGoogleFit: profile?.appGoogleFit ?? true,
    appAppleHealth: profile?.appAppleHealth ?? false,
    appFitbit: profile?.appFitbit ?? false,
    appGarmin: profile?.appGarmin ?? true,
    appStrava: profile?.appStrava ?? false
  };

  const settings = { ...baseSettings, ...draftOverrides };

  const updateSetting = (key, value) => {
    setDraftOverrides(prev => ({ ...prev, [key]: value }));
    updateProfile({ [key]: value }).catch(() => {});
    if (key === 'theme') {
      setThemeMode(value);
    }
  };

  const commitDraftField = (key, transform) => {
    if (draftOverrides[key] === undefined) return;
    const finalVal = transform ? transform(draftOverrides[key]) : draftOverrides[key];
    setDraftOverrides(prev => ({ ...prev, [key]: finalVal }));
    updateProfile({ [key]: finalVal }).catch(() => {});
  };

  const triggerDangerAction = (action) => { setDangerAction(action); setShowDangerModal(true); };

  const confirmDangerAction = async () => {
    if (dangerAction === 'Delete Account') {
      if (currentUser?.metadata?.lastSignInTime) {
        const lastSignIn = new Date(currentUser.metadata.lastSignInTime).getTime();
        const diffMinutes = (Date.now() - lastSignIn) / (1000 * 60);
        if (diffMinutes > 5) {
          setStatusNotice('For security, please sign out and sign back in before deleting your account.');
          setShowDangerModal(false);
          return;
        }
      }

      setIsDeleting(true);
      try {
        await deleteAllUserData(currentUser.uid);
        localStorage.clear();
        sessionStorage.clear();
        await deleteUserAccount();
        setIsDeleting(false);
        setShowDangerModal(false);
        navigate('/login', { replace: true });
      } catch (error) {
        setIsDeleting(false);
        setShowDangerModal(false);
        setStatusNotice('Error deleting account: ' + error.message);
        console.error('Account deletion failed:', error);
      }
    } else if (dangerAction === 'Clear Workout Data') {
      setIsDeleting(true);
      try {
        await clearWorkouts();
        setShowDangerModal(false);
        setStatusNotice('Workout history cleared.');
      } catch {
        setStatusNotice('Failed to clear workout history.');
      } finally {
        setIsDeleting(false);
      }
    } else if (dangerAction === 'Factory Reset') {
      setIsDeleting(true);
      try {
        await factoryReset();
        setShowDangerModal(false);
        setStatusNotice('Profile and logs reset to defaults.');
      } catch {
        setStatusNotice('Failed to reset profile.');
      } finally {
        setIsDeleting(false);
      }
    }
  };

  const handleChangePassword = async () => {
    const targetEmail = currentUser?.email || settings.email;
    if (!targetEmail) {
      setStatusNotice('No account email found.');
      return;
    }
    try {
      await resetPassword(targetEmail);
      setStatusNotice(`Password reset link sent to ${targetEmail}.`);
    } catch {
      setStatusNotice('Failed to send reset email.');
    }
  };

  const handleManageSubscription = () => {
    setStatusNotice('FitLife Pro membership is active on this account.');
  };

  const handleViewDevices = () => {
    setStatusNotice('Current session is active on this device.');
  };

  const handleExportData = () => {
    if (!workouts || workouts.length === 0) {
      setStatusNotice('No workout data to export.');
      return;
    }

    let csvString = 'Date,Workout Name,Duration (min),Total Volume\n';
    workouts.forEach(workout => {
      const rawDate = workout.createdAt || workout.date || workout.timestamp;
      const date = rawDate ? new Date(rawDate).toLocaleDateString() : 'Unknown';
      const name = workout.name ? `"${String(workout.name).replace(/"/g, '""')}"` : 'Workout';
      const duration = workout.durationMinutes ?? workout.duration ?? 0;
      const volume = workout.volumeLifted ?? workout.totalVolume ?? 0;
      csvString += `${date},${name},${duration},${volume}\n`;
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvString);
    const link = document.createElement('a');
    link.setAttribute('href', csvContent);
    link.setAttribute('download', 'fitlife_workout_history.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setStatusNotice('Workout history exported as CSV.');
  };

  const handleClearCache = () => {
    localStorage.removeItem('aicoach-messages-v3');
    localStorage.removeItem('aicoach-messages-v2');
    setStatusNotice('Local app cache cleared successfully.');
  };

  const handleResetAI = () => {
    if (window.confirm("Reset your AI Coach preferences (personality, difficulty, sensitivity, and strength) to defaults?")) {
      setDraftOverrides(prev => ({
        ...prev,
        aiPersonality: 'Motivational',
        workoutDifficulty: 'Intermediate',
        recoverySensitivity: 50,
        aiStrength: 80
      }));
      updateProfile({
        aiPersonality: 'Motivational',
        workoutDifficulty: 'Intermediate',
        recoverySensitivity: 50,
        aiStrength: 80
      }).catch(() => {});
      setStatusNotice('AI Coach preferences reset to defaults.');
    }
  };

  const Integrations = [
    { id: 'appGoogleFit', name: 'Google Fit', color: '#EA4335', icon: Activity },
    { id: 'appAppleHealth', name: 'Apple Health', color: '#FF2D55', icon: Heart },
    { id: 'appFitbit', name: 'Fitbit', color: '#00B0B9', icon: Activity },
    { id: 'appGarmin', name: 'Garmin', color: '#6366F1', icon: Clock },
    { id: 'appStrava', name: 'Strava', color: '#FC4C02', icon: Activity }
  ];

  const sectionCard = {
    background: 'var(--glass-bg)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid var(--glass-border)',
    borderRadius: 24,
    overflow: 'hidden',
    boxShadow: 'var(--shadow-sm)',
    marginBottom: 'var(--space-4)',
  };

  const sectionTitle = {
    fontFamily: 'var(--font-display)',
    fontSize: 'var(--text-lg)',
    fontWeight: 700,
    marginBottom: 'var(--space-3)',
    display: 'flex', alignItems: 'center', gap: 8
  };

  return (
    <div className="page-transition animate-fadeIn" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', paddingBottom: 120 }}>
      {/* ── Page Title ── */}
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 800, margin: 0 }}>Settings</h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 4 }}>
          Account, AI preferences &amp; app settings
        </p>
      </div>

      {statusNotice && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--bg-secondary)', border: '1px solid var(--border-secondary)', fontSize: 13, color: 'var(--text-primary)', marginBottom: 8 }}>
          {statusNotice}
        </div>
      )}

      {/* ── Animated Sliding Tabs ── */}
      <div style={{ marginBottom: 'var(--space-4)' }}>
        <SlidingTabs
          tabs={['Account', 'AI & Training', 'App & Theme', 'Data']}
          activeTab={activeTab}
          onChange={setActiveTab}
          layoutId="settings-tab-pill"
          ariaLabel="Settings sections"
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.2 }}
        >
          {activeTab === 'Account' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              {/* ── Profile Card ── */}
              <div className="card glass-premium" style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 'var(--space-4)' }}>
                <div style={{
                  width: 52, height: 52, borderRadius: '50%', background: 'var(--gradient-primary)', color: 'var(--brand-on-primary)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 22, flexShrink: 0
                }}>
                  {settings.name?.charAt(0) || 'A'}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{settings.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{currentUser?.email || settings.email}</div>
                  <span className="badge" style={{ background: 'var(--gradient-accent)', color: 'var(--brand-on-primary)', marginTop: 4, display: 'inline-block' }}>Member</span>
                </div>
              </div>

              {/* ── Stats Row 2x2 ── */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
                <div className="card glass-premium" style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <div style={{ color: 'var(--brand-warning)', marginBottom: 6 }}><Zap size={20} /></div>
                  <div style={{ fontSize: 26, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{profile?.streak || 0}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Day Streak</div>
                </div>
                <div className="card glass-premium" style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <div style={{ color: 'var(--brand-success)', marginBottom: 6 }}><Goal size={20} /></div>
                  <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{settings.workoutDifficulty}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Fitness Level</div>
                </div>
                <div className="card glass-premium" style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <div style={{ color: 'var(--brand-info)', marginBottom: 6 }}><Activity size={20} /></div>
                  <div style={{ fontSize: 26, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{settings.aiStrength}%</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>AI Strength</div>
                  <div style={{ height: 3, background: 'var(--bg-tertiary)', borderRadius: 2, marginTop: 6 }}>
                    <div style={{ width: `${settings.aiStrength}%`, height: '100%', background: 'var(--brand-info)', borderRadius: 2 }} />
                  </div>
                </div>
                <div className="card glass-premium" style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <div style={{ color: 'var(--brand-primary)', marginBottom: 6 }}><Monitor size={20} /></div>
                  <div style={{ fontSize: 18, fontWeight: 800, fontFamily: 'var(--font-display)' }}>{settings.daysPerWeek}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Days / Week</div>
                </div>
              </div>

              {/* ── Account Settings ── */}
              <div>
                <h2 style={sectionTitle}><User size={20} color="var(--brand-primary)" /> Account</h2>
                <div style={sectionCard}>
                  <SettingsRow title="Display Name">
                    <input
                      className="input"
                      value={settings.name}
                      onChange={e => setDraftOverrides(prev => ({ ...prev, name: e.target.value }))}
                      onBlur={() => commitDraftField('name', v => String(v || '').trim() || 'Athlete')}
                      style={{ width: '100%' }}
                    />
                  </SettingsRow>
                  <SettingsRow title="Email Address" desc="Managed by your sign-in provider">
                    <input className="input" type="email" value={currentUser?.email || settings.email} readOnly disabled style={{ width: '100%', opacity: 0.7 }} />
                  </SettingsRow>
                  <SettingsRow title="Password" desc="Send a reset link to your email">
                    <button type="button" className="btn btn-secondary w-full" onClick={handleChangePassword}>Change Password</button>
                  </SettingsRow>
                  <SettingsRow title="Membership" desc="Active FitLife Plan">
                    <button type="button" className="btn btn-primary w-full" onClick={handleManageSubscription}>Membership Status</button>
                  </SettingsRow>
                </div>
              </div>

              {/* ── Privacy & Security ── */}
              <div>
                <h2 style={sectionTitle}><Shield size={20} color="var(--brand-success)" /> Privacy &amp; Security</h2>
                <div style={sectionCard}>
                  <div style={{ padding: 'var(--space-4)', borderBottom: '1px solid var(--border-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                        Security Status <CheckCircle size={14} color="var(--brand-success)" />
                      </div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Protected via Firebase Authentication</div>
                    </div>
                    <span className="badge badge-success">Active</span>
                  </div>
                  <SwitchRow title="Security Prompts" desc="Require extra confirmation for account actions"
                    isOn={settings.twoFactorAuth} onToggle={() => updateSetting('twoFactorAuth', !settings.twoFactorAuth)} />
                  <SettingsRow title="Active Devices" desc="Check current signed-in session">
                    <button type="button" className="btn btn-secondary w-full" onClick={handleViewDevices}>View Devices</button>
                  </SettingsRow>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'AI & Training' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <h2 style={sectionTitle}><Zap size={20} color="var(--brand-warning)" /> AI &amp; Personalization</h2>
                <div style={sectionCard}>
                  <SettingsRow title="AI Coach Personality" desc="Choose how your AI trainer communicates">
                    <select className="input select" value={settings.aiPersonality} onChange={e => updateSetting('aiPersonality', e.target.value)} style={{ width: '100%' }}>
                      <option>Strict</option>
                      <option>Motivational</option>
                      <option>Friendly</option>
                      <option>Science-Based</option>
                    </select>
                  </SettingsRow>
                  <SettingsRow title="Workout Difficulty">
                    <select className="input select" value={settings.workoutDifficulty} onChange={e => updateSetting('workoutDifficulty', e.target.value)} style={{ width: '100%' }}>
                      <option>Beginner</option>
                      <option>Intermediate</option>
                      <option>Advanced</option>
                    </select>
                  </SettingsRow>
                  <SettingsRow title={`Workout Duration: ${settings.workoutDuration} min`}>
                    <input type="range" min="15" max="120" step="15" value={settings.workoutDuration} onChange={e => updateSetting('workoutDuration', parseInt(e.target.value, 10))} className="premium-range" style={{ width: '100%' }} />
                  </SettingsRow>
                  <SettingsRow title={`Days per Week: ${settings.daysPerWeek} days`}>
                    <input type="range" min="1" max="7" value={settings.daysPerWeek} onChange={e => updateSetting('daysPerWeek', parseInt(e.target.value, 10))} className="premium-range" style={{ width: '100%' }} />
                  </SettingsRow>
                  <SettingsRow title={`Recovery Sensitivity: ${settings.recoverySensitivity}%`} desc="Adjusts rest day frequency">
                    <input type="range" min="0" max="100" value={settings.recoverySensitivity} onChange={e => updateSetting('recoverySensitivity', parseInt(e.target.value, 10))} className="premium-range" style={{ width: '100%' }} />
                  </SettingsRow>
                  <SettingsRow title={`AI Assistance Level: ${settings.aiStrength}%`}>
                    <input type="range" min="0" max="100" value={settings.aiStrength} onChange={e => updateSetting('aiStrength', parseInt(e.target.value, 10))} className="premium-range" style={{ width: '100%' }} />
                  </SettingsRow>
                </div>
              </div>

              <div>
                <h2 style={sectionTitle}><Bell size={20} color="var(--brand-info)" /> Notifications</h2>
                <div style={sectionCard}>
                  <SwitchRow title="Workout Reminders" desc="Daily reminder at your preferred time"
                    isOn={settings.notifWorkoutReminders} onToggle={() => updateSetting('notifWorkoutReminders', !settings.notifWorkoutReminders)} />
                  <SwitchRow title="Daily AI Tips" desc="Personalized nutrition & recovery coaching"
                    isOn={settings.notifDailyTips} onToggle={() => updateSetting('notifDailyTips', !settings.notifDailyTips)} />
                  <SwitchRow title="Nutrition Reminders" desc="Meal & water intake nudges"
                    isOn={settings.notifNutrition} onToggle={() => updateSetting('notifNutrition', !settings.notifNutrition)} />
                  <SwitchRow title="Achievement Alerts" desc="Celebrate milestones and PRs"
                    isOn={settings.notifAchievements} onToggle={() => updateSetting('notifAchievements', !settings.notifAchievements)} />
                  <SwitchRow title="Weekly Summary" desc="Progress report delivered every Sunday"
                    isOn={settings.notifWeeklySummary} onToggle={() => updateSetting('notifWeeklySummary', !settings.notifWeeklySummary)} />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'App & Theme' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <h2 style={sectionTitle}><Palette size={20} color="var(--brand-primary)" /> Appearance</h2>
                <div style={sectionCard}>
                  <SettingsRow title="App Theme">
                    <select className="input select" value={settings.theme} onChange={e => updateSetting('theme', e.target.value)} style={{ width: '100%' }}>
                      <option>Dark Mode</option>
                      <option>Light Mode</option>
                      <option>System Theme</option>
                    </select>
                  </SettingsRow>
                  <SettingsRow title="Accent Color">
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {['#FFFFFF', '#E4E4E7', '#38BDF8', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6'].map(color => (
                        <button
                          key={color}
                          type="button"
                          aria-label={`Select accent color ${color}`}
                          onClick={() => {
                            setDraftOverrides(prev => ({ ...prev, accentColor: color, accentTheme: 'v2' }));
                            updateProfile({ accentColor: color, accentTheme: 'v2' }).catch(() => {});
                          }}
                          style={{
                            width: 32, height: 32, borderRadius: '50%', background: color, cursor: 'pointer',
                            border: settings.accentColor === color ? '3px solid var(--text-primary)' : '1px solid var(--border-secondary)',
                            boxShadow: settings.accentColor === color ? 'var(--shadow-sm)' : 'none',
                            transition: 'all 0.2s'
                          }}
                        />
                      ))}
                    </div>
                  </SettingsRow>
                  <SwitchRow title="Compact Layout" desc="Reduce spacing for more data density"
                    isOn={settings.compactLayout} onToggle={() => updateSetting('compactLayout', !settings.compactLayout)} />
                  <SwitchRow title="Reduced Motion" desc="Disable UI animations"
                    isOn={settings.reducedMotion} onToggle={() => updateSetting('reducedMotion', !settings.reducedMotion)} />
                </div>
              </div>

              <div>
                <h2 style={sectionTitle}><Activity size={20} color="var(--brand-primary)" /> Preferences</h2>
                <div style={sectionCard}>
                  <SettingsRow title="Weight Unit">
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className={`btn ${settings.weightUnit === 'Kg' ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1 }} onClick={() => updateSetting('weightUnit', 'Kg')}>Kg</button>
                      <button type="button" className={`btn ${settings.weightUnit === 'Lbs' ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1 }} onClick={() => updateSetting('weightUnit', 'Lbs')}>Lbs</button>
                    </div>
                  </SettingsRow>
                  <SettingsRow title="Height Unit">
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className={`btn ${settings.heightUnit === 'Cm' ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1 }} onClick={() => updateSetting('heightUnit', 'Cm')}>Cm</button>
                      <button type="button" className={`btn ${settings.heightUnit === 'Ft' ? 'btn-primary' : 'btn-secondary'}`} style={{ flex: 1 }} onClick={() => updateSetting('heightUnit', 'Ft')}>Ft</button>
                    </div>
                  </SettingsRow>
                  <SettingsRow title="Daily Calorie Goal">
                    <input
                      className="input"
                      type="number"
                      min="800"
                      max="10000"
                      value={settings.calorieGoal}
                      onChange={e => setDraftOverrides(prev => ({ ...prev, calorieGoal: e.target.value }))}
                      onBlur={() => commitDraftField('calorieGoal', v => Math.max(800, Math.min(10000, Number(v) || 2500)))}
                      style={{ width: '100%' }}
                    />
                  </SettingsRow>
                  <SettingsRow title="Water Intake Goal (Liters)">
                    <input
                      className="input"
                      type="number"
                      min="0.5"
                      max="12"
                      step="0.5"
                      value={settings.waterGoal}
                      onChange={e => setDraftOverrides(prev => ({ ...prev, waterGoal: e.target.value }))}
                      onBlur={() => commitDraftField('waterGoal', v => Math.max(0.5, Math.min(12, Number(v) || 3)))}
                      style={{ width: '100%' }}
                    />
                  </SettingsRow>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'Data' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
              <div>
                <h2 style={sectionTitle}><LinkIcon size={20} color="#00B0B9" /> Connected Apps</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
                  {Integrations.map(app => (
                    <div key={app.id} className="card glass-premium" style={{ padding: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 14 }}>
                      <div style={{ width: 44, height: 44, borderRadius: 12, background: `${app.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: app.color, flexShrink: 0 }}>
                        <app.icon size={22} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: 15 }}>{app.name}</div>
                        <div style={{ fontSize: 12, color: settings[app.id] ? 'var(--brand-success)' : 'var(--text-tertiary)' }}>
                          {settings[app.id] ? 'Preference enabled' : 'Not connected'}
                        </div>
                      </div>
                      <CustomSwitch isOn={settings[app.id]} label={`Toggle ${app.name}`} onToggle={() => updateSetting(app.id, !settings[app.id])} />
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ marginTop: 'var(--space-4)' }}>
                <h2 style={sectionTitle}><RefreshCw size={20} color="var(--text-secondary)" /> Data &amp; Advanced</h2>
                <div style={sectionCard}>
                  <SettingsRow title="Export Workout History" desc="Download your data in CSV format">
                    <button type="button" className="btn btn-secondary w-full" onClick={handleExportData}><Download size={14} style={{ marginRight: 6 }} /> Export Data</button>
                  </SettingsRow>
                  <SettingsRow title="Clear Cache" desc="Frees up local storage space on your device">
                    <button type="button" className="btn btn-secondary w-full" onClick={handleClearCache}>Clear Cache</button>
                  </SettingsRow>
                  <SettingsRow title="Reset AI Learning" desc="Resets your AI coach personality, difficulty, and strength to defaults">
                    <button type="button" className="btn btn-secondary w-full" onClick={handleResetAI}>Reset AI</button>
                  </SettingsRow>
                </div>
              </div>

              <div>
                <h2 style={{ ...sectionTitle, color: 'var(--brand-danger)' }}><AlertTriangle size={20} /> Danger Zone</h2>
                <div style={{ ...sectionCard, border: '1px solid rgba(239, 68, 68, 0.3)', background: 'rgba(239, 68, 68, 0.02)', marginBottom: 'var(--space-8)' }}>
                  <SettingsRow title="Delete Account" desc="Permanently delete your account and all data" dangerous>
                    <button type="button" className="btn w-full" style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--brand-danger)', border: '1px solid rgba(239,68,68,0.25)' }} onClick={() => triggerDangerAction('Delete Account')}>Delete Account</button>
                  </SettingsRow>
                  <SettingsRow title="Remove All Workout Data" desc="Clear entire workout history" dangerous>
                    <button type="button" className="btn w-full" style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--brand-danger)', border: '1px solid rgba(239,68,68,0.25)' }} onClick={() => triggerDangerAction('Clear Workout Data')}>Clear Data</button>
                  </SettingsRow>
                  <SettingsRow title="Factory Reset Profile" desc="Reset all settings and workout logs to default" dangerous>
                    <button type="button" className="btn w-full" style={{ background: 'rgba(239,68,68,0.1)', color: 'var(--brand-danger)', border: '1px solid rgba(239,68,68,0.25)' }} onClick={() => triggerDangerAction('Factory Reset')}>Factory Reset</button>
                  </SettingsRow>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* ── Danger Modal ── */}
      <AnimatePresence>
        {showDangerModal && (
          <div role="dialog" aria-modal="true" aria-label="Confirm Action" style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 'var(--space-4)' }}>
            <motion.div
              style={{ position: 'absolute', inset: 0, background: 'var(--bg-modal)', backdropFilter: 'blur(4px)' }}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => !isDeleting && setShowDangerModal(false)}
            />
            <motion.div
              className="card glass-premium"
              style={{ position: 'relative', width: '100%', maxWidth: 440, border: '1px solid rgba(239,68,68,0.35)', marginBottom: 'calc(80px + max(env(safe-area-inset-bottom), 0px))' }}
              initial={{ scale: 0.9, opacity: 0, y: 40 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 40 }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, color: 'var(--brand-danger)' }}>
                <AlertTriangle size={24} />
                <h3 style={{ fontSize: 18, fontWeight: 700 }}>Confirm Action</h3>
              </div>

              {dangerAction === 'Delete Account' ? (
                <div style={{ color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.5, fontSize: 14 }}>
                  <p style={{ marginBottom: 12 }}>
                    This action is <strong>permanent and cannot be undone</strong>.
                  </p>
                  <p style={{ marginBottom: 8 }}>The following will be completely deleted:</p>
                  <ul style={{ paddingLeft: 20, marginBottom: 12, listStyleType: 'disc' }}>
                    <li>User Profile &amp; Preferences</li>
                    <li>Workout History &amp; Saved Plans</li>
                    <li>Nutrition Data &amp; Progress Tracking</li>
                    <li>Analytics &amp; AI Memory (Chat History)</li>
                    <li>All Firebase Data &amp; Authentication Account</li>
                  </ul>
                  <p>Are you absolutely sure you want to delete your account?</p>
                </div>
              ) : (
                <p style={{ color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.5, fontSize: 14 }}>
                  Are you sure you want to proceed with <strong>{dangerAction}</strong>? This action cannot be undone.
                </p>
              )}

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="button" className="btn btn-secondary" style={{ flex: 1 }} onClick={() => setShowDangerModal(false)} disabled={isDeleting}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8 }}
                  onClick={confirmDangerAction}
                  disabled={isDeleting}
                >
                  {isDeleting ? <Loader size={18} style={{ animation: 'spin 1s linear infinite' }} /> : 'Confirm'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
