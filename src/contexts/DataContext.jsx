import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import {
  saveUserProfile,
  saveWorkout,
  saveWeeklySchedule,
  saveNutritionLog,
  saveProgressRecord,
  subscribeToUserProfile,
  subscribeToWorkouts,
  subscribeToWeeklySchedule,
  subscribeToProgress,
  subscribeToNutrition,
  subscribeToTimeline,
  saveTimelineEvent,
  clearUserWorkouts,
  deleteAllUserData
} from '../services/firestoreService';
import { getLocalDateKey, processWorkout, runDailyCheck } from '../services/IntelligenceEngine';

const DataContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export function useData() {
  const context = useContext(DataContext);
  if (!context) {
    throw new Error('useData must be used inside a DataProvider.');
  }
  return context;
}

export function DataProvider({ children }) {
  const { currentUser } = useAuth();
  return (
    <DataProviderInner key={currentUser?.uid || 'anon'} currentUser={currentUser}>
      {children}
    </DataProviderInner>
  );
}

function DataProviderInner({ currentUser, children }) {
  const [profile, setProfile] = useState(null);
  const [prs, setPrs] = useState(null);
  const [workouts, setWorkouts] = useState([]);
  const [weightLogs, setWeightLogs] = useState([]);
  const [schedule, setSchedule] = useState(null);
  const [nutritionLogs, setNutritionLogs] = useState([]);
  const [timelineEvents, setTimelineEvents] = useState([]);
  const [loading, setLoading] = useState(Boolean(currentUser));

  const latestStateRef = useRef({ profile: null, workouts: [], weightLogs: [] });
  useEffect(() => {
    latestStateRef.current = { profile, workouts, weightLogs };
  }, [profile, workouts, weightLogs]);

  useEffect(() => {
    if (!currentUser) {
      return;
    }

    const uid = currentUser.uid;
    const defaultProfileData = {
      xp: 0,
      level: 1,
      streak: 0,
      totalWorkouts: 0,
      badges: [],
      onboardingCompleted: false,
      onboardingStep: 1
    };

    const unsubProfile = subscribeToUserProfile(
      uid,
      (data) => {
        const finalProfile = { ...defaultProfileData, ...data };
        setProfile(finalProfile);
        setPrs(finalProfile.prs || { bench: { current: 0 }, squat: { current: 0 }, deadlift: { current: 0 }, ohp: { current: 0 } });
        setLoading(false);
      },
      () => {
        setProfile(prev => prev || defaultProfileData);
        setLoading(false);
      }
    );

    const unsubWorkouts = subscribeToWorkouts(uid, 50, (data) => setWorkouts(data || []), () => setWorkouts([]));
    const unsubSchedule = subscribeToWeeklySchedule(uid, (data) => setSchedule(data || {}), () => setSchedule({}));
    const unsubNutrition = subscribeToNutrition(uid, 30, (data) => setNutritionLogs(data || []), () => setNutritionLogs([]));
    const unsubTimeline = subscribeToTimeline(uid, 50, (data) => setTimelineEvents(data || []), () => setTimelineEvents([]));
    const unsubProgress = subscribeToProgress(
      uid,
      90,
      (data) => setWeightLogs(data ? data.filter(p => p.type === 'weight') : []),
      () => setWeightLogs([])
    );

    const dailyTimer = setTimeout(() => {
      if (latestStateRef.current.profile) {
        runDailyCheck(uid, latestStateRef.current, saveTimelineEvent).catch(() => {});
      }
    }, 3000);

    return () => {
      clearTimeout(dailyTimer);
      unsubProfile?.();
      unsubWorkouts?.();
      unsubSchedule?.();
      unsubNutrition?.();
      unsubTimeline?.();
      unsubProgress?.();
    };
  }, [currentUser]);

  const updateProfile = async (updates) => {
    if (!currentUser) return;
    const prevProfile = profile;
    setProfile(prev => ({ ...prev, ...updates }));
    try {
      await saveUserProfile(currentUser.uid, updates);
    } catch (err) {
      setProfile(prevProfile);
      console.error('Failed to update profile to Firestore:', err);
      throw err;
    }
  };

  const addWorkout = async (workout) => {
    if (!currentUser) return;

    const nowIso = new Date().toISOString();
    const workoutWithMeta = { ...workout, createdAt: workout.createdAt || nowIso };

    const todayKey = getLocalDateKey();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayKey = getLocalDateKey(yesterday);
    const lastKey = profile?.lastWorkoutDate || '';
    const nextStreak = lastKey === todayKey
      ? (profile?.streak || 1)
      : lastKey === yesterdayKey
        ? (profile?.streak || 0) + 1
        : 1;

    const currentState = { profile: { ...profile, streak: nextStreak }, prs, workouts };
    const { newPRsDetected, updatedPRs, newBadges } = processWorkout(workoutWithMeta, currentState);

    const newXp = (profile?.xp || 0) + 100;
    const newLevel = Math.floor(newXp / 1000) + 1;
    const allBadges = [...new Set([...(profile?.badges || []), ...newBadges])];

    const prevWorkouts = workouts;
    setWorkouts(prev => [workoutWithMeta, ...prev]);

    try {
      await saveWorkout(currentUser.uid, workoutWithMeta);
      await updateProfile({
        xp: newXp,
        level: newLevel,
        streak: nextStreak,
        lastWorkoutDate: todayKey,
        totalWorkouts: (profile?.totalWorkouts || 0) + 1,
        prs: updatedPRs,
        badges: allBadges
      });

      if (newPRsDetected.length > 0 || newBadges.length > 0) {
        window.dispatchEvent(new CustomEvent('celebrationTriggered', { detail: { prs: newPRsDetected, badges: newBadges } }));
      }
    } catch (err) {
      setWorkouts(prevWorkouts);
      console.error('Failed to save workout to Firestore:', err);
      throw err;
    }
  };

  const updateSchedule = async (newSchedule) => {
    if (!currentUser) return;
    const prevSchedule = schedule;
    setSchedule(newSchedule);
    try {
      await saveWeeklySchedule(currentUser.uid, newSchedule);
    } catch (err) {
      setSchedule(prevSchedule);
      console.error('Failed to save schedule to Firestore:', err);
      throw err;
    }
  };

  const addNutritionLog = async (log) => {
    if (!currentUser) return;
    const logWithDate = { ...log, date: log.date || new Date().toISOString() };
    const prevLogs = nutritionLogs;
    setNutritionLogs(prev => [logWithDate, ...prev]);
    try {
      await saveNutritionLog(currentUser.uid, logWithDate);
    } catch (err) {
      setNutritionLogs(prevLogs);
      console.error('Failed to save nutrition log to Firestore:', err);
      throw err;
    }
  };

  const addProgressRecord = async (record) => {
    if (!currentUser) return;
    const recordWithDate = { ...record, date: record.date || new Date().toISOString() };
    const prevWeightLogs = weightLogs;
    if (recordWithDate.type === 'weight') {
      setWeightLogs(prev => [recordWithDate, ...prev]);
    }
    try {
      await saveProgressRecord(currentUser.uid, recordWithDate);
    } catch (err) {
      if (recordWithDate.type === 'weight') {
        setWeightLogs(prevWeightLogs);
      }
      console.error('Failed to save progress record to Firestore:', err);
      throw err;
    }
  };

  const updatePr = async (lift, weight) => {
    if (!currentUser) return;
    const prevPrs = prs;
    const newPrs = {
      ...prs,
      [lift]: { previous: prs?.[lift]?.current || 0, current: weight }
    };
    setPrs(newPrs);
    try {
      await updateProfile({ prs: newPrs });
    } catch (err) {
      setPrs(prevPrs);
      console.error('Failed to update PR to Firestore:', err);
      throw err;
    }
  };

  const clearWorkouts = async () => {
    if (!currentUser) return;
    const prevWorkouts = workouts;
    setWorkouts([]);
    try {
      await clearUserWorkouts(currentUser.uid);
      await updateProfile({ totalWorkouts: 0, streak: 0, lastWorkoutDate: '' });
    } catch (err) {
      setWorkouts(prevWorkouts);
      console.error('Failed to clear workouts:', err);
      throw err;
    }
  };

  const factoryReset = async () => {
    if (!currentUser) return;
    try {
      await deleteAllUserData(currentUser.uid);
      const resetProfile = {
        xp: 0,
        level: 1,
        streak: 0,
        totalWorkouts: 0,
        badges: [],
        onboardingCompleted: true,
        onboardingStep: 7
      };
      await saveUserProfile(currentUser.uid, resetProfile);
      setProfile(resetProfile);
      setPrs({ bench: { current: 0 }, squat: { current: 0 }, deadlift: { current: 0 }, ohp: { current: 0 } });
      setWorkouts([]);
      setWeightLogs([]);
      setSchedule({});
      setNutritionLogs([]);
      setTimelineEvents([]);
    } catch (err) {
      console.error('Failed to factory reset:', err);
      throw err;
    }
  };

  const value = {
    profile,
    prs,
    workouts,
    weightLogs,
    schedule,
    nutritionLogs,
    timelineEvents,
    loading,
    addWorkout,
    updateProfile,
    updateSchedule,
    addNutritionLog,
    addProgressRecord,
    clearWorkouts,
    factoryReset,
    updatePr
  };

  return (
    <DataContext.Provider value={value}>
      {children}
    </DataContext.Provider>
  );
}
