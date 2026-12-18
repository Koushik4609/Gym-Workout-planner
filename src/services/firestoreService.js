import {
  doc, setDoc, getDoc, deleteDoc,
  collection, addDoc, getDocs, query, orderBy, limit, onSnapshot
} from 'firebase/firestore';
import { db } from '../config/firebase';

// ── User Profile ──
export async function saveUserProfile(uid, profileData) {
  try {
    const docRef = doc(db, 'users', uid);
    console.log(`Writing to Firestore path: users/${uid}`);
    await setDoc(docRef, {
      ...profileData,
      updatedAt: new Date().toISOString()
    }, { merge: true });
    console.log("Firestore write successful: saveUserProfile");
  } catch (error) {
    console.error("Firestore write failed (saveUserProfile):", error);
    throw error;
  }
}

export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  return snap.exists() ? snap.data() : null;
}

// ── Workout History ──
export async function saveWorkout(uid, workoutData) {
  try {
    const colRef = collection(db, 'users', uid, 'workouts');
    console.log(`Writing to Firestore path: users/${uid}/workouts`);
    const docRef = await addDoc(colRef, {
      ...workoutData,
      createdAt: new Date().toISOString()
    });
    console.log("Firestore write successful: saveWorkout");
    return docRef;
  } catch (error) {
    console.error("Firestore write failed (saveWorkout):", error);
    throw error;
  }
}

export async function getWorkoutHistory(uid, limitCount = 30) {
  const q = query(
    collection(db, 'users', uid, 'workouts'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── Weekly Schedule ──
export async function saveWeeklySchedule(uid, schedule) {
  try {
    const docRef = doc(db, 'users', uid, 'schedule', 'weekly');
    console.log(`Writing to Firestore path: users/${uid}/schedule/weekly`);
    await setDoc(docRef, {
      ...schedule,
      updatedAt: new Date().toISOString()
    });
    console.log("Firestore write successful: saveWeeklySchedule");
  } catch (error) {
    console.error("Firestore write failed (saveWeeklySchedule):", error);
    throw error;
  }
}

export async function getWeeklySchedule(uid) {
  const snap = await getDoc(doc(db, 'users', uid, 'schedule', 'weekly'));
  return snap.exists() ? snap.data() : null;
}

// ── Progress Records ──
export async function saveProgressRecord(uid, record) {
  try {
    const colRef = collection(db, 'users', uid, 'progress');
    console.log(`Writing to Firestore path: users/${uid}/progress`);
    const docRef = await addDoc(colRef, {
      ...record,
      date: record.date || new Date().toISOString()
    });
    console.log("Firestore write successful: saveProgressRecord");
    return docRef;
  } catch (error) {
    console.error("Firestore write failed (saveProgressRecord):", error);
    throw error;
  }
}

export async function getProgressRecords(uid, limitCount = 90) {
  const q = query(
    collection(db, 'users', uid, 'progress'),
    orderBy('date', 'desc'),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── Nutrition Logs ──
export async function saveNutritionLog(uid, logData) {
  try {
    const colRef = collection(db, 'users', uid, 'nutrition');
    console.log(`Writing to Firestore path: users/${uid}/nutrition`);
    const docRef = await addDoc(colRef, {
      ...logData,
      date: logData.date || new Date().toISOString()
    });
    console.log("Firestore write successful: saveNutritionLog");
    return docRef;
  } catch (error) {
    console.error("Firestore write failed (saveNutritionLog):", error);
    throw error;
  }
}

export async function getNutritionLogs(uid, limitCount = 30) {
  const q = query(
    collection(db, 'users', uid, 'nutrition'),
    orderBy('date', 'desc'),
    limit(limitCount)
  );
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ id: d.id, ...d.data() }));
}

// ── Real-Time Listeners ──

export function subscribeToUserProfile(uid, callback, onError) {
  return onSnapshot(
    doc(db, 'users', uid),
    (docSnap) => {
      callback(docSnap.exists() ? docSnap.data() : null);
    },
    (error) => {
      console.error('subscribeToUserProfile error:', error);
      onError?.(error);
    }
  );
}

export function subscribeToWorkouts(uid, limitCount = 50, callback, onError) {
  const q = query(
    collection(db, 'users', uid, 'workouts'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    },
    (error) => {
      console.error('subscribeToWorkouts error:', error);
      onError?.(error);
    }
  );
}

export function subscribeToWeeklySchedule(uid, callback, onError) {
  return onSnapshot(
    doc(db, 'users', uid, 'schedule', 'weekly'),
    (docSnap) => {
      if (!docSnap.exists()) {
        callback(null);
        return;
      }
      const scheduleData = { ...docSnap.data() };
      delete scheduleData.updatedAt;
      callback(scheduleData);
    },
    (error) => {
      console.error('subscribeToWeeklySchedule error:', error);
      onError?.(error);
    }
  );
}

export function subscribeToProgress(uid, limitCount = 90, callback, onError) {
  const q = query(
    collection(db, 'users', uid, 'progress'),
    orderBy('date', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    },
    (error) => {
      console.error('subscribeToProgress error:', error);
      onError?.(error);
    }
  );
}

export function subscribeToNutrition(uid, limitCount = 30, callback, onError) {
  const q = query(
    collection(db, 'users', uid, 'nutrition'),
    orderBy('date', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    },
    (error) => {
      console.error('subscribeToNutrition error:', error);
      onError?.(error);
    }
  );
}

// ── Timeline ──
export async function saveTimelineEvent(uid, event) {
  try {
    const colRef = collection(db, 'users', uid, 'timeline');
    console.log(`Writing to Firestore path: users/${uid}/timeline`);
    const docRef = await addDoc(colRef, {
      ...event,
      createdAt: new Date().toISOString()
    });
    console.log("Firestore write successful: saveTimelineEvent");
    return docRef;
  } catch (error) {
    console.error("Firestore write failed (saveTimelineEvent):", error);
    throw error;
  }
}

export function subscribeToTimeline(uid, limitCount = 50, callback, onError) {
  const q = query(
    collection(db, 'users', uid, 'timeline'),
    orderBy('createdAt', 'desc'),
    limit(limitCount)
  );
  return onSnapshot(
    q,
    (snap) => {
      callback(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    },
    (error) => {
      console.error('subscribeToTimeline error:', error);
      onError?.(error);
    }
  );
}

export async function clearUserWorkouts(uid) {
  const colRef = collection(db, 'users', uid, 'workouts');
  const snap = await getDocs(colRef);
  if (!snap.empty) {
    await Promise.all(snap.docs.map(d => deleteDoc(d.ref)));
  }
}

// ── Account Deletion ──
export async function deleteAllUserData(uid) {
  try {
    console.log(`Starting deletion of all Firestore data for user: ${uid}`);
    
    // Subcollections to clear
    const subcollections = ['workouts', 'progress', 'nutrition', 'timeline'];
    
    for (const colName of subcollections) {
      const colRef = collection(db, 'users', uid, colName);
      const snap = await getDocs(colRef);
      if (!snap.empty) {
        const deletePromises = snap.docs.map(d => deleteDoc(d.ref));
        await Promise.all(deletePromises);
        console.log(`Deleted ${snap.size} documents from ${colName}`);
      }
    }
    
    // Delete the weekly schedule document explicitly if it exists
    const scheduleRef = doc(db, 'users', uid, 'schedule', 'weekly');
    await deleteDoc(scheduleRef);
    console.log("Deleted weekly schedule");

    // Finally, delete the main user document
    const userDocRef = doc(db, 'users', uid);
    await deleteDoc(userDocRef);
    console.log("Deleted main user document");

    console.log("All user Firestore data successfully deleted.");
  } catch (error) {
    console.error("Failed to delete all user data:", error);
    throw error;
  }
}
