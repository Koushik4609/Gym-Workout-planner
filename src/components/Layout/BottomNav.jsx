import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { LayoutDashboard, Dumbbell, Calendar, Bot, User } from 'lucide-react';
import './BottomNav.css';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dash' },
  { to: '/workout/active', icon: Dumbbell, label: 'Workout' },
  { to: '/schedule', icon: Calendar, label: 'Plan' },
  { to: '/coach', icon: Bot, label: 'Coach' },
  { to: '/profile', icon: User, label: 'Profile' },
];

export default function BottomNav() {
  return (
    <nav className="bottom-nav">
      {navItems.map(item => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}
        >
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId="bottom-nav-pill"
                  className="bottom-nav-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                />
              )}
              <item.icon size={22} className="bottom-nav-icon" />
              <span className="bottom-nav-label">{item.label}</span>
            </>
          )}
        </NavLink>
      ))}
    </nav>
  );
}
