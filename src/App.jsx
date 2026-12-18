import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { DataProvider, useData } from './contexts/DataContext';
import { ThemeProvider } from './contexts/ThemeContext';
import Layout from './components/Layout/Layout';
import CelebrationModal from './components/CelebrationModal';

// Lazy load heavy components
const Login = lazy(() => import('./pages/Login'));
const Signup = lazy(() => import('./pages/Signup'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Profile = lazy(() => import('./pages/Profile'));
const WorkoutGenerator = lazy(() => import('./pages/WorkoutGenerator'));
const WeeklySchedule = lazy(() => import('./pages/WeeklySchedule'));
const ExerciseLibrary = lazy(() => import('./pages/ExerciseLibrary'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Nutrition = lazy(() => import('./pages/Nutrition'));
const AICoach = lazy(() => import('./pages/AICoach'));
const ActiveWorkout = lazy(() => import('./pages/ActiveWorkout'));
const FormAnalysis = lazy(() => import('./pages/FormAnalysis'));
const Progress = lazy(() => import('./pages/Progress'));
const Achievements = lazy(() => import('./pages/Achievements'));
const Settings = lazy(() => import('./pages/Settings'));
const Onboarding = lazy(() => import('./pages/Onboarding'));

// Loading Fallback
const PageLoader = () => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: 'var(--bg-primary)' }}>
    <div className="spinner" style={{ width: 40, height: 40, borderWidth: 4, borderColor: 'var(--brand-primary) transparent' }} />
  </div>
);

function ProtectedRoute({ children }) {
  const { currentUser } = useAuth();
  const { profile, loading } = useData();
  const location = useLocation();

  console.log("ProtectedRoute - UID:", currentUser?.uid);
  console.log("ProtectedRoute - onboardingCompleted:", profile?.onboardingCompleted);
  console.log("ProtectedRoute - onboardingStep:", profile?.onboardingStep);
  console.log("ProtectedRoute - Current route:", location.pathname);

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }
  if (loading || !profile) {
    return <PageLoader />;
  }
  
  if (profile && !profile.onboardingCompleted && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }
  if (profile && profile.onboardingCompleted && location.pathname === '/onboarding') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

function PublicRoute({ children }) {
  const { currentUser } = useAuth();
  return currentUser ? <Navigate to="/dashboard" replace /> : children;
}

function AppRoutes() {
  const { profile } = useData();

  useEffect(() => {
    const rootStyle = document.documentElement.style;
    const isCustomV2 = profile?.accentTheme === 'v2' && profile?.accentColor;
    const rawAccent = isCustomV2 ? profile.accentColor.trim() : '';
    const isDefaultMono = !rawAccent || ['#FFFFFF', '#FFF', '#090A0D'].includes(rawAccent.toUpperCase());

    if (isDefaultMono) {
      rootStyle.removeProperty('--brand-primary');
      rootStyle.removeProperty('--brand-primary-light');
      rootStyle.removeProperty('--brand-on-primary');
      rootStyle.removeProperty('--gradient-primary');
      rootStyle.removeProperty('--gradient-accent');
    } else {
      let hex = rawAccent.replace('#', '');
      if (hex.length === 3) {
        hex = hex.split('').map(ch => ch + ch).join('');
      }
      const rVal = parseInt(hex.slice(0, 2), 16);
      const gVal = parseInt(hex.slice(2, 4), 16);
      const bVal = parseInt(hex.slice(4, 6), 16);
      const r = Number.isNaN(rVal) ? 255 : rVal;
      const g = Number.isNaN(gVal) ? 255 : gVal;
      const b = Number.isNaN(bVal) ? 255 : bVal;
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const onPrimary = luminance > 0.62 ? '#090A0D' : '#FFFFFF';

      rootStyle.setProperty('--brand-primary', rawAccent);
      rootStyle.setProperty('--brand-primary-light', rawAccent);
      rootStyle.setProperty('--brand-on-primary', onPrimary);
      rootStyle.setProperty('--gradient-primary', `linear-gradient(135deg, ${rawAccent} 0%, ${rawAccent} 100%)`);
      rootStyle.setProperty('--gradient-accent', `linear-gradient(135deg, ${rawAccent} 0%, ${rawAccent} 100%)`);
    }

    document.body.classList.toggle('compact-layout', !!profile?.compactLayout);
    document.body.classList.toggle('reduced-motion', !!profile?.reducedMotion);
  }, [profile]);

  return (
    <>
      <Suspense fallback={<PageLoader />}>
        <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
            <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />
            <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />

            {/* Protected Routes */}
            <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
            <Route path="/" element={<ProtectedRoute><Layout /></ProtectedRoute>}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="profile" element={<Profile />} />
              <Route path="generator" element={<WorkoutGenerator />} />
              <Route path="schedule" element={<WeeklySchedule />} />
              <Route path="exercises" element={<ExerciseLibrary />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="nutrition" element={<Nutrition />} />
              <Route path="coach" element={<AICoach />} />
              <Route path="workout/active" element={<ActiveWorkout />} />
              <Route path="form-analysis" element={<FormAnalysis />} />
              <Route path="progress" element={<Progress />} />
              <Route path="achievements" element={<Achievements />} />
              <Route path="settings" element={<Settings />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
      </Suspense>
      <CelebrationModal />
    </>
  );
}

export default function App() {
  console.log("App rendered");
  return (
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <ThemeProvider>
          <AuthProvider>
            <DataProvider>
              <AppRoutes />
            </DataProvider>
          </AuthProvider>
        </ThemeProvider>
      </BrowserRouter>
    </MotionConfig>
  );
}
