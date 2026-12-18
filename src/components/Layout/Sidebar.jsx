import { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { useData } from '../../contexts/DataContext';
import {
  LayoutDashboard, Dumbbell, Calendar, BookOpen, TrendingUp,
  UtensilsCrossed, Bot, User, LogOut, Zap, X, Activity, Trophy, Settings
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/generator', icon: Zap, label: 'AI Generator' },
  { to: '/workout/active', icon: Dumbbell, label: 'Active Workout' },
  { to: '/schedule', icon: Calendar, label: 'Schedule' },
  { to: '/exercises', icon: BookOpen, label: 'Exercises' },
  
  { to: '/analytics', icon: TrendingUp, label: 'Analytics' },
  { to: '/nutrition', icon: UtensilsCrossed, label: 'Nutrition' },
  { to: '/progress', icon: Activity, label: 'Progress' },
  { to: '/achievements', icon: Trophy, label: 'Achievements' },
  { to: '/coach', icon: Bot, label: 'AI Coach' },
  
  { to: '/profile', icon: User, label: 'My Profile' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Sidebar({ isOpen, onClose }) {
  const { currentUser, logout } = useAuth();
  const { profile } = useData();
  const navigate = useNavigate();

  async function handleLogout() {
    try {
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    const onResize = () => {
      if (window.innerWidth > 768) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
    };
  }, [isOpen, onClose]);

  const initials = currentUser?.displayName
    ? currentUser.displayName.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(n => n[0]).join('').toUpperCase() || 'U'
    : 'U';

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            className="sidebar-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
        )}
      </AnimatePresence>
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="sidebar-logo">
            <motion.div
              className="sidebar-logo-icon"
              whileHover={{ rotate: 180, scale: 1.08 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
            >
              <Activity size={22} />
            </motion.div>
            <div>
              <div className="sidebar-logo-text">FitLife</div>
              <div className="sidebar-logo-sub">AI Workout Planner</div>
            </div>
          </div>
          <button type="button" className="sidebar-close-btn" onClick={onClose} aria-label="Close navigation menu">
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav">
          <span className="sidebar-section-label">Main Menu</span>
          {navItems.slice(0, 5).map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="nav-item-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <item.icon size={20} className="nav-item-icon" />
                  <span className="nav-item-label">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}

          <span className="sidebar-section-label">Insights & Progress</span>
          {navItems.slice(5, 10).map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="nav-item-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <item.icon size={20} className="nav-item-icon" />
                  <span className="nav-item-label">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}

          <span className="sidebar-section-label">Account</span>
          {navItems.slice(10).map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="sidebar-active-pill"
                      className="nav-item-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <item.icon size={20} className="nav-item-icon" />
                  <span className="nav-item-label">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-user-avatar">{initials}</div>
            <div className="sidebar-user-info">
              <div className="sidebar-user-name">{currentUser?.displayName || 'User'}</div>
              <div className="sidebar-user-email">
                {currentUser?.email || ''} 
                {profile && <span style={{ marginLeft: 6, color: 'var(--brand-primary)', fontWeight: 600 }}>• Lvl {profile.level}</span>}
              </div>
            </div>
            <button onClick={handleLogout} className="btn btn-ghost btn-icon" title="Log out">
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
      <style>{`
        .sidebar-overlay {
          display: none;
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.5);
          z-index: var(--z-modal-backdrop);
        }
        .sidebar-close-btn {
          display: none;
          border: 1px solid var(--border-primary);
          background: var(--bg-tertiary);
          color: var(--text-secondary);
          width: 44px;
          height: 44px;
          border-radius: var(--radius-md);
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: background var(--transition-fast), color var(--transition-fast);
        }
        .sidebar-close-btn:hover {
          background: var(--bg-card-hover);
          color: var(--text-primary);
        }
        @media (max-width: 768px) {
          .sidebar-overlay { display: block; }
          .sidebar-close-btn { display: flex; }
          .sidebar-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
          }
        }
      `}</style>
    </>
  );
}
