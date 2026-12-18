/**
 * IntelligenceEngine
 * Centralized logic for correlating data, calculating recovery, detecting PRs, and generating insights.
 */

export function getLocalDateKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const calculateRecoveryScore = (profile, nutritionLogs = [], weightLogs = [], recentWorkouts = []) => {
  let score = 75;
  const today = getLocalDateKey();

  if (Array.isArray(weightLogs) && weightLogs.some(w => getLocalDateKey(w.date) === today)) {
    score += 2;
  }

  const recentWorkoutDays = new Set(
    (recentWorkouts || [])
      .slice(0, 7)
      .map(w => getLocalDateKey(w.createdAt || w.date))
      .filter(Boolean)
  );

  if (recentWorkoutDays.size >= 5) {
    score -= 15;
  } else if (recentWorkoutDays.size >= 3) {
    score -= 10;
  }

  const todaysNutrition = (nutritionLogs || []).filter(n => getLocalDateKey(n.date) === today);
  const totalWater = todaysNutrition.reduce((acc, log) => acc + (Number(log.water) || 0), 0);
  const waterGoal = Number(profile?.waterGoal) || 3;

  if (totalWater >= waterGoal) {
    score += 15;
  } else if (totalWater < 1) {
    score -= 15;
  }

  score = Math.max(0, Math.min(100, score));

  let status;
  if (score < 40) status = 'Poor';
  else if (score < 65) status = 'Average';
  else if (score < 85) status = 'Good';
  else status = 'Excellent';

  return { score, status };
};

function mapCanonicalLiftKey(rawName = '') {
  const lower = rawName.toLowerCase();
  if (lower.includes('bench')) return 'bench';
  if (lower.includes('squat')) return 'squat';
  if (lower.includes('deadlift')) return 'deadlift';
  if (lower.includes('overhead') || lower.includes('ohp') || lower.includes('shoulder press')) return 'ohp';
  return lower;
}

export const detectPersonalRecords = (workout, currentPRs) => {
  const newPRsDetected = [];
  const updatedPRs = { ...(currentPRs || {}) };

  if (!workout?.exercises?.length) return { newPRsDetected, updatedPRs };

  workout.exercises.forEach(ex => {
    const liftKey = mapCanonicalLiftKey(ex.name);
    let maxWeight = 0;

    (ex.setsData || []).forEach(set => {
      if (set.completed === false) return;
      const w = Number(set.weight) || 0;
      if (w > maxWeight) maxWeight = w;
    });

    if (maxWeight > 0) {
      const existingPR = Number(updatedPRs[liftKey]?.current) || 0;
      if (maxWeight > existingPR) {
        newPRsDetected.push({ lift: ex.name, oldPR: existingPR, newPR: maxWeight });
        updatedPRs[liftKey] = {
          previous: existingPR,
          current: maxWeight,
          date: new Date().toISOString()
        };
      }
    }
  });

  return { newPRsDetected, updatedPRs };
};

export const evaluateAchievements = (profile, _newWorkout, newPRs) => {
  const currentBadges = profile?.badges || [];
  const newBadges = [];

  if ((profile?.streak || 0) >= 7 && !currentBadges.includes('7_DAY_STREAK')) {
    newBadges.push('7_DAY_STREAK');
  }

  if ((newPRs?.length || 0) > 0 && !currentBadges.includes('FIRST_PR')) {
    newBadges.push('FIRST_PR');
  }

  return newBadges;
};

export const processWorkout = (workout, currentState) => {
  const { profile, prs } = currentState;
  const { newPRsDetected, updatedPRs } = detectPersonalRecords(workout, prs || {});
  const newBadges = evaluateAchievements(profile, workout, newPRsDetected);

  return {
    newPRsDetected,
    updatedPRs,
    newBadges
  };
};

// ── AI Timeline Triggers ──

export const evaluatePlateaus = (workouts) => {
  if (!workouts || workouts.length < 10) return null;

  const benchWorkouts = workouts.filter(w => w.exercises?.some(e => e.name?.toLowerCase().includes('bench')));

  if (benchWorkouts.length >= 4) {
    const weights = benchWorkouts.slice(0, 4).map(w => {
      const ex = w.exercises.find(e => e.name?.toLowerCase().includes('bench'));
      const vals = (ex?.setsData || []).map(s => Number(s.weight) || 0).filter(v => v > 0);
      return vals.length > 0 ? Math.max(...vals) : 0;
    });

    const isPlateau = weights.every(w => w === weights[0] && w > 0);
    if (isPlateau) {
      return {
        type: 'WARNING',
        title: 'Plateau Detected',
        body: 'Your Bench Press has not improved in 4 sessions. Recommend changing workout volume or rep ranges.',
        icon: 'Activity'
      };
    }
  }
  return null;
};

export const generatePredictions = (profile, weightLogs) => {
  if (!weightLogs || weightLogs.length < 3) return null;

  const sorted = [...weightLogs].sort((a, b) => new Date(a.date) - new Date(b.date));
  const first = Number(sorted[0]?.weight) || 0;
  const last = Number(sorted[sorted.length - 1]?.weight) || 0;
  const diff = last - first;
  const goal = (profile?.goal || profile?.fitnessGoal || '').toLowerCase();
  const isCutting = goal.includes('loss') || goal.includes('cut') || goal.includes('lean');

  if (diff > 0.5 && !isCutting) {
    return {
      type: 'PREDICTION',
      title: 'Muscle Gain Forecast',
      body: `Weight increased by ${diff.toFixed(1)}kg alongside your strength training, tracking well toward lean mass gain.`,
      icon: 'TrendingUp'
    };
  }
  if (diff < -0.5 && isCutting) {
    return {
      type: 'PREDICTION',
      title: 'Fat Loss Forecast',
      body: `Weight decreased by ${Math.abs(diff).toFixed(1)}kg. You are trending cleanly toward your cut target.`,
      icon: 'TrendingDown'
    };
  }
  return null;
};

export const runDailyCheck = async (uid, state, saveTimelineEvent) => {
  if (!uid) return;
  const { workouts, weightLogs, profile } = state;
  const today = getLocalDateKey();
  const storageKey = `fitlife-last-ai-check-${uid}`;
  const lastCheck = localStorage.getItem(storageKey);

  if (lastCheck === today) return;

  const eventsToSave = [];

  const plateau = evaluatePlateaus(workouts);
  if (plateau) eventsToSave.push(plateau);

  const prediction = generatePredictions(profile, weightLogs);
  if (prediction) eventsToSave.push(prediction);

  const streak = profile?.streak || 0;
  if (streak > 0 && streak % 5 === 0) {
    eventsToSave.push({
      type: 'SUMMARY',
      title: 'Consistency Milestone',
      body: `You have trained for ${streak} consecutive days. Keep your recovery dialed in.`,
      icon: 'Flame'
    });
  }

  for (const event of eventsToSave) {
    await saveTimelineEvent(uid, event);
  }

  localStorage.setItem(storageKey, today);
};
