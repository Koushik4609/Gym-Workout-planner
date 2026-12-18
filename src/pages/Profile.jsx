import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useData } from '../contexts/DataContext';
import { motion } from 'framer-motion';
import { SpotlightCard, AnimatedNumber } from '../components/MotionPrimitives';
import {
  CheckCircle2, User, Activity, Dumbbell,
  HeartPulse, Utensils, Edit3, X, Save, Camera
} from 'lucide-react';
import './Profile.css';

const INJURY_OPTIONS = ['Shoulder', 'Knee', 'Lower Back', 'Neck', 'Wrist', 'Ankle', 'None'];

function compressAvatarToDataUrl(file, maxW = 256, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function Profile() {
  const { currentUser } = useAuth();
  const { profile: dataProfile, updateProfile } = useData();

  const [editingSection, setEditingSection] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const profile = dataProfile || {};

  const handleEdit = (section) => {
    setSaveError('');
    setEditForm({
      ...profile,
      workoutDays: profile.workoutDays || profile.daysPerWeek || 4,
      waterIntake: profile.waterIntake || profile.waterGoal || ''
    });
    setEditingSection(section);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaveError('');

    if (editingSection === 'personal') {
      const age = Number(editForm.age);
      if (editForm.age !== '' && (Number.isNaN(age) || age < 12 || age > 100)) {
        setSaveError('Age must be between 12 and 100.');
        return;
      }
    }
    if (editingSection === 'metrics') {
      const h = Number(editForm.height);
      const w = Number(editForm.weight);
      const bf = Number(editForm.bodyFat);
      if (editForm.height !== '' && (Number.isNaN(h) || h < 100 || h > 250)) {
        setSaveError('Height must be between 100 and 250 cm.');
        return;
      }
      if (editForm.weight !== '' && (Number.isNaN(w) || w < 25 || w > 350)) {
        setSaveError('Weight must be between 25 and 350 kg.');
        return;
      }
      if (editForm.bodyFat !== '' && editForm.bodyFat !== undefined && (Number.isNaN(bf) || bf < 3 || bf > 70)) {
        setSaveError('Body fat must be between 3% and 70%.');
        return;
      }
    }
    if (editingSection === 'workout') {
      const days = Number(editForm.workoutDays);
      if (editForm.workoutDays !== '' && (Number.isNaN(days) || days < 1 || days > 7)) {
        setSaveError('Days per week must be between 1 and 7.');
        return;
      }
    }

    const payload = { ...editForm };
    if (payload.workoutDays !== undefined) payload.daysPerWeek = Number(payload.workoutDays) || 4;
    if (payload.waterIntake !== undefined && payload.waterIntake !== '') payload.waterGoal = Number(payload.waterIntake) || 3;

    setSaving(true);
    try {
      if (updateProfile) await updateProfile(payload);
      setEditingSection(null);
    } catch {
      setSaveError('Failed to save profile changes. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setSaveError('');
    setEditingSection(null);
  };

  const handleAvatarUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const photoURL = await compressAvatarToDataUrl(file);
      await updateProfile({ photoURL });
    } catch {
      setSaveError('Failed to update profile photo.');
    }
  };

  const toggleInjuryEdit = (injury) => {
    setEditForm(prev => {
      const curr = prev.injuries || [];
      if (injury === 'None') return { ...prev, injuries: ['None'] };
      const withoutNone = curr.filter(i => i !== 'None');
      return {
        ...prev,
        injuries: withoutNone.includes(injury)
          ? withoutNone.filter(i => i !== injury)
          : [...withoutNone, injury]
      };
    });
  };

  const containerVars = { hidden: { opacity: 0 }, visible: { opacity: 1, transition: { staggerChildren: 0.08 } } };
  const itemVars = { hidden: { opacity: 0, y: 15 }, visible: { opacity: 1, y: 0 } };

  const renderEditableCard = (title, icon, sectionId, fields) => {
    const isEditing = editingSection === sectionId;
    return (
      <motion.div variants={itemVars} className="prof-card">
        <div className="prof-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="prof-card-icon">{icon}</div>
            <h2 className="prof-card-title">{title}</h2>
          </div>
          {!isEditing ? (
            <button type="button" className="prof-icon-btn" aria-label={`Edit ${title}`} onClick={() => handleEdit(sectionId)}>
              <Edit3 size={18} />
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="prof-icon-btn cancel" aria-label="Cancel edits" onClick={handleCancel} disabled={saving}>
                <X size={18} />
              </button>
              <button type="button" className="prof-icon-btn save" aria-label="Save edits" onClick={handleSave} disabled={saving}>
                <Save size={18} />
              </button>
            </div>
          )}
        </div>

        <div className="prof-card-content">
          <div className="prof-grid">
            {fields.map(field => {
              const displayVal = profile[field.key] ?? (field.fallbackKey ? profile[field.fallbackKey] : undefined);
              const inputVal = editForm[field.key] ?? '';
              return (
                <div key={field.key} className="prof-field">
                  <label className="prof-label">{field.label}</label>
                  {isEditing ? (
                    field.type === 'select' ? (
                      <select
                        className="prof-input"
                        value={inputVal}
                        onChange={e => setEditForm({ ...editForm, [field.key]: e.target.value })}
                      >
                        <option value="">Select</option>
                        {field.options.map(opt => <option key={opt} value={opt}>{opt}</option>)}
                      </select>
                    ) : (
                      <input
                        className="prof-input"
                        type={field.type || 'text'}
                        min={field.min}
                        max={field.max}
                        step={field.step}
                        value={inputVal}
                        onChange={e => setEditForm({ ...editForm, [field.key]: e.target.value })}
                      />
                    )
                  ) : (
                    <div className="prof-value">{displayVal !== undefined && displayVal !== '' ? displayVal : 'Not set'}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>
    );
  };

  const avatarSrc = profile.photoURL || currentUser?.photoURL;

  return (
    <motion.div className="profile-page-container" variants={containerVars} initial="hidden" animate="visible">
      {/* ── Premium Hero Header ── */}
      <SpotlightCard variants={itemVars} className="prof-hero">
        <div className="prof-avatar-container">
          <div className="prof-avatar">
            {avatarSrc ? <img src={avatarSrc} alt="Profile" /> : <User size={48} />}
          </div>
          <label className="prof-badge-verified" style={{ cursor: 'pointer' }} title="Update profile photo" aria-label="Upload profile photo">
            <Camera size={14} />
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} />
          </label>
        </div>
        <div className="prof-hero-info">
          <h1 className="prof-hero-name" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {profile.name || currentUser?.displayName || 'Fitness Athlete'}
            <CheckCircle2 size={18} color="var(--brand-success)" />
          </h1>
          <div className="prof-hero-username">{profile.nickname ? `"${profile.nickname}"` : currentUser?.email}</div>
          <div className="prof-hero-stats" style={{ marginTop: 12 }}>
            <div className="prof-stat-pill">{profile.fitnessGoal || 'No Goal Set'}</div>
            <div className="prof-stat-pill">Level <AnimatedNumber value={Math.floor((profile.xp || 0) / 1000) + 1} /></div>
          </div>
        </div>
      </SpotlightCard>

      {saveError && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'rgba(255,69,58,0.1)', border: '1px solid rgba(255,69,58,0.3)', color: '#fca5a5', fontSize: 13 }}>
          {saveError}
        </div>
      )}

      {/* ── 1. Personal Details ── */}
      {renderEditableCard('Personal Details', <User size={20} />, 'personal', [
        { label: 'Full Name', key: 'name' },
        { label: 'Nickname', key: 'nickname' },
        { label: 'Age', key: 'age', type: 'number', min: 12, max: 100 },
        { label: 'Gender', key: 'gender', type: 'select', options: ['Male', 'Female', 'Other'] }
      ])}

      {/* ── 2. Body Metrics ── */}
      {renderEditableCard('Body Metrics', <Activity size={20} />, 'metrics', [
        { label: 'Height (cm)', key: 'height', type: 'number', min: 100, max: 250 },
        { label: 'Weight (kg)', key: 'weight', type: 'number', min: 25, max: 350, step: 0.1 },
        { label: 'Body Fat (%)', key: 'bodyFat', type: 'number', min: 3, max: 70, step: 0.1 },
        { label: 'Activity Level', key: 'activityLevel', type: 'select', options: ['Sedentary', 'Lightly Active', 'Moderately Active', 'Very Active'] }
      ])}

      {/* ── 3. Workout Preferences ── */}
      {renderEditableCard('Workout Preferences', <Dumbbell size={20} />, 'workout', [
        { label: 'Primary Goal', key: 'fitnessGoal', type: 'select', options: ['Build Muscle', 'Lose Fat', 'Maintain Weight', 'Build Strength', 'Improve Endurance', 'Improve Overall Health', 'Body Recomposition'] },
        { label: 'Experience', key: 'experience', type: 'select', options: ['Beginner', 'Intermediate', 'Advanced'] },
        { label: 'Location', key: 'workoutLocation', type: 'select', options: ['Gym', 'Home', 'Both'] },
        { label: 'Days per Week', key: 'workoutDays', fallbackKey: 'daysPerWeek', type: 'number', min: 1, max: 7 },
        { label: 'Duration (mins)', key: 'workoutDuration', type: 'select', options: ['20', '40', '60', '90+'] }
      ])}

      {/* ── 4. Lifestyle & Nutrition ── */}
      {renderEditableCard('Lifestyle & Nutrition', <Utensils size={20} />, 'lifestyle', [
        { label: 'Diet Type', key: 'diet', type: 'select', options: ['Vegetarian', 'Eggetarian', 'Non-Vegetarian', 'Vegan'] },
        { label: 'Avg Sleep (hrs)', key: 'sleepHours', type: 'number', min: 2, max: 16, step: 0.5 },
        { label: 'Water Intake (L)', key: 'waterIntake', fallbackKey: 'waterGoal', type: 'number', min: 0.5, max: 12, step: 0.5 },
        { label: 'Daily Steps Goal', key: 'dailySteps', type: 'number', min: 1000, max: 50000, step: 500 }
      ])}

      {/* ── 5. Health (Editable) ── */}
      <motion.div variants={itemVars} className="prof-card">
        <div className="prof-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className="prof-card-icon"><HeartPulse size={20} /></div>
            <h2 className="prof-card-title">Health</h2>
          </div>
          {editingSection !== 'health' ? (
            <button type="button" className="prof-icon-btn" aria-label="Edit Health" onClick={() => handleEdit('health')}>
              <Edit3 size={18} />
            </button>
          ) : (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="prof-icon-btn cancel" aria-label="Cancel edits" onClick={handleCancel} disabled={saving}>
                <X size={18} />
              </button>
              <button type="button" className="prof-icon-btn save" aria-label="Save edits" onClick={handleSave} disabled={saving}>
                <Save size={18} />
              </button>
            </div>
          )}
        </div>
        <div className="prof-card-content">
          <div className="prof-field" style={{ marginBottom: 16 }}>
            <label className="prof-label">Injuries</label>
            {editingSection === 'health' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {INJURY_OPTIONS.map(injury => {
                  const selected = (editForm.injuries || []).includes(injury);
                  return (
                    <button
                      key={injury}
                      type="button"
                      onClick={() => toggleInjuryEdit(injury)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: 100,
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer',
                        background: selected ? 'var(--brand-primary)' : 'var(--bg-tertiary)',
                        color: selected ? 'var(--brand-on-primary)' : 'var(--text-primary)',
                        border: `1px solid ${selected ? 'var(--brand-primary)' : 'var(--border-primary)'}`
                      }}
                    >
                      {injury}
                    </button>
                  );
                })}
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {(profile.injuries || []).map(i => (
                  <div key={i} style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-primary)', padding: '6px 12px', borderRadius: 100, fontSize: 13, fontWeight: 600 }}>{i}</div>
                ))}
                {(!profile.injuries || profile.injuries.length === 0) && <span className="prof-value">None</span>}
              </div>
            )}
          </div>
          <div className="prof-field">
            <label className="prof-label">Medical Conditions</label>
            {editingSection === 'health' ? (
              <textarea
                className="prof-input"
                rows={3}
                value={editForm.medicalConditions || ''}
                onChange={e => setEditForm({ ...editForm, medicalConditions: e.target.value })}
                placeholder="E.g., Asthma, Hypertension..."
                style={{ resize: 'vertical', marginTop: 4 }}
              />
            ) : (
              <div className="prof-value">{profile.medicalConditions || 'None'}</div>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
