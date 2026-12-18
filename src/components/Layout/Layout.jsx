import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import BottomNav from './BottomNav';
import WorkoutTimer from '../WorkoutTimer';

const pageTitles = {
  '/dashboard': 'Dashboard',
  '/generator': 'Workout Generator',
  '/workout/active': 'Active Workout',
  '/schedule': 'Weekly Schedule',
  '/exercises': 'Exercise Library',
  '/analytics': 'Analytics',
  '/form-analysis': 'Form Analysis',
  '/nutrition': 'Nutrition',
  '/progress': 'Progress',
  '/achievements': 'Achievements',
  '/coach': 'AI Coach',
  '/profile': 'My Profile',
  '/settings': 'Settings'
};

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
  const title = pageTitles[location.pathname] || 'FitLife';

  const isCoach = location.pathname === '/coach';

  return (
    <div className="app-layout">
      <div className="app-ambient-backdrop" aria-hidden="true">
        <div className="app-ambient-grid" />
        <div className="app-ambient-ribbon" />
      </div>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className={`main-content ${isCoach ? 'coach-main-content' : ''}`}>
        {!isCoach && <TopBar title={title} onMenuToggle={() => setSidebarOpen(prev => !prev)} />}
        <main className={`page-content ${isCoach ? 'coach-page-content' : ''}`}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 18, scale: 0.99, filter: 'blur(6px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
            style={isCoach ? { height: '100%', display: 'flex', flexDirection: 'column' } : undefined}
          >
            <Outlet context={{ setSidebarOpen }} />
          </motion.div>
        </main>
      </div>
      <WorkoutTimer />
      {!isCoach && <BottomNav />}
    </div>
  );
}
