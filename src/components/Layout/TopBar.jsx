import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, CheckCircle2, Dumbbell, Flame, Menu } from 'lucide-react';
import { useData } from '../../contexts/DataContext';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function TopBar({ title, onMenuToggle }) {
  const [notifOpen, setNotifOpen] = useState(false);
  const { profile, schedule, workouts } = useData();
  const popoverRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!notifOpen) return;
    const handleClickOutside = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [notifOpen]);

  const todayName = DAYS[new Date().getDay()];
  const todayPlan = schedule?.[todayName];
  const notifications = [
    todayPlan && !todayPlan.isRest
      ? {
          id: 'today',
          icon: Dumbbell,
          title: `Today's Session: ${todayPlan.name || todayPlan.label || 'Workout'}`,
          meta: `${todayPlan.exercises?.length || 0} exercises queued`,
          to: '/workout/active'
        }
      : {
          id: 'today-rest',
          icon: CheckCircle2,
          title: `${todayName} Recovery Day`,
          meta: 'Hydrate, hit protein, and recover well.',
          to: '/schedule'
        },
    {
      id: 'streak',
      icon: Flame,
      title: `${profile?.streak || 0} Day Streak • Level ${profile?.level || 1}`,
      meta: `${workouts?.length || 0} workouts logged total`,
      to: '/analytics'
    }
  ];

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="mobile-menu-toggle" onClick={onMenuToggle} aria-label="Open navigation menu">
          <Menu size={20} />
        </button>
        <motion.h1
          key={title}
          className="topbar-title"
          initial={{ opacity: 0, x: -8, filter: 'blur(4px)' }}
          animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        >
          {title}
        </motion.h1>
      </div>
      <div className="topbar-right" ref={popoverRef} style={{ position: 'relative' }}>
        <motion.div
          whileHover={{ scale: 1.04 }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            borderRadius: 999,
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-primary)',
            fontSize: 12,
            fontWeight: 700,
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-primary)'
          }}
        >
          <Flame size={14} color="var(--brand-warning)" />
          <span>{profile?.streak || 0}D</span>
        </motion.div>
        <motion.button
          type="button"
          className="btn btn-ghost btn-icon"
          title="Notifications"
          aria-label="Notifications"
          aria-expanded={notifOpen}
          whileHover={{ rotate: [0, -10, 10, -5, 0] }}
          transition={{ duration: 0.4 }}
          onClick={() => setNotifOpen(prev => !prev)}
          style={{ position: 'relative' }}
        >
          <Bell size={18} />
          {todayPlan && !todayPlan.isRest && (
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                top: 10,
                right: 11,
                width: 7,
                height: 7,
                borderRadius: '50%',
                background: 'var(--brand-success)',
                boxShadow: '0 0 0 2px var(--bg-primary)'
              }}
            />
          )}
        </motion.button>

        <AnimatePresence>
          {notifOpen && (
            <motion.div
              role="dialog"
              aria-label="Notifications"
              initial={{ opacity: 0, y: -8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              style={{
                position: 'absolute',
                top: 'calc(100% + 10px)',
                right: 0,
                width: 300,
                maxWidth: 'calc(100vw - 32px)',
                background: 'var(--bg-card)',
                border: '1px solid var(--border-secondary)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--surface-specular), var(--shadow-lg)',
                padding: 10,
                zIndex: 450,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                transformOrigin: 'top right'
              }}
            >
              <div style={{ padding: '6px 8px', fontSize: 12, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                Activity Feed
              </div>
              {notifications.map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setNotifOpen(false);
                      navigate(item.to);
                    }}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: 10,
                      padding: '10px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-primary)',
                      background: 'var(--bg-secondary)',
                      color: 'var(--text-primary)',
                      cursor: 'pointer'
                    }}
                  >
                    <Icon size={16} style={{ marginTop: 2, flexShrink: 0, color: 'var(--brand-primary)' }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3 }}>{item.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--text-tertiary)', marginTop: 2 }}>{item.meta}</div>
                    </div>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}
