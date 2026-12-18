import { motion, useMotionValue, useSpring } from 'framer-motion';
import { Dumbbell } from 'lucide-react';
import authHero from '../../assets/auth-hero.jpg';
import { KineticText, SpotlightCard } from '../MotionPrimitives';
import './Auth.css';

export const GoogleIcon = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

function BrandLockup() {
  return (
    <motion.div
      className="fit-auth-brand"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div
        className="fit-auth-brand-mark"
        whileHover={{ rotate: 180, scale: 1.08 }}
        transition={{ type: 'spring', stiffness: 320, damping: 20 }}
      >
        <Dumbbell size={17} strokeWidth={2.3} />
      </motion.div>
      <span className="fit-auth-brand-name">FitLife</span>
      <span className="fit-auth-brand-tag">OS</span>
    </motion.div>
  );
}

export default function AuthShell({
  stageHeadline = 'Show up.',
  stageHeadlineMuted = 'Put in the work.',
  stageSubtext = 'Structured splits, progressive overload, and recovery tracking in one clean training log.',
  title,
  subtitle,
  children
}) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const imgX = useSpring(rawX, { stiffness: 60, damping: 20 });
  const imgY = useSpring(rawY, { stiffness: 60, damping: 20 });
  const hudX = useSpring(useMotionValue(0), { stiffness: 90, damping: 22 });
  const hudY = useSpring(useMotionValue(0), { stiffness: 90, damping: 22 });

  const handleStageMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(-nx * 18);
    rawY.set(-ny * 12);
    hudX.set(nx * 10);
    hudY.set(ny * 8);
    e.currentTarget.style.setProperty('--stage-mx', `${((nx + 0.5) * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty('--stage-my', `${((ny + 0.5) * 100).toFixed(1)}%`);
  };

  const handleStageMouseLeave = () => {
    rawX.set(0);
    rawY.set(0);
    hudX.set(0);
    hudY.set(0);
  };

  return (
    <div className="fit-auth-root">
      {/* Desktop Left Photography Stage */}
      <aside
        className="fit-auth-stage"
        aria-label="FitLife brand showcase"
        onMouseMove={handleStageMouseMove}
        onMouseLeave={handleStageMouseLeave}
      >
        <motion.div className="fit-auth-hero-media" style={{ x: imgX, y: imgY }}>
          <img
            src={authHero}
            alt="Athlete preparing to deadlift an Olympic barbell in a dark gym"
            className="fit-auth-hero-img"
          />
        </motion.div>
        <div className="fit-auth-stage-grid" />
        <div className="fit-auth-stage-glow" />
        <div className="fit-auth-hero-scrim" />

        <div className="fit-auth-stage-top">
          <BrandLockup />
          <div className="fit-auth-status-pill">
            <span className="fit-auth-pulse-dot" />
            <span>Training System Ready</span>
            <svg width="34" height="14" viewBox="0 0 34 14" fill="none" aria-hidden="true">
              <motion.path
                d="M1 7H7L10 2L14 12L18 4L21 9L24 7H33"
                stroke="#30d158"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0, opacity: 0.3 }}
                animate={{ pathLength: [0, 1, 1], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
              />
            </svg>
          </div>
        </div>

        <div className="fit-auth-stage-bottom">
          <div className="fit-auth-hero-row">
            <motion.div className="fit-auth-stage-copy" style={{ x: hudX, y: hudY }}>
              <h1 className="fit-auth-headline">
                <KineticText text={stageHeadline} delay={0.05} stagger={0.06} />
                <span className="fit-auth-headline-muted">
                  <KineticText text={stageHeadlineMuted} delay={0.2} stagger={0.06} />
                </span>
              </h1>
              <motion.p
                className="fit-auth-lead"
                initial={{ opacity: 0, y: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                transition={{ duration: 0.6, delay: 0.34, ease: [0.16, 1, 0.3, 1] }}
              >
                {stageSubtext}
              </motion.p>
            </motion.div>

            {/* Precision Animated Telemetry Sparkline Card */}
            <SpotlightCard
              beam
              tilt
              className="fit-auth-hud-card"
              initial={{ opacity: 0, y: 20, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.65, delay: 0.38, ease: [0.16, 1, 0.3, 1] }}
            >
              <div className="fit-hud-head">
                <span>WEEKLY VOLUME</span>
                <span className="fit-hud-delta">+14.2%</span>
              </div>
              <svg width="100%" height="44" viewBox="0 0 180 44" fill="none" aria-hidden="true">
                <defs>
                  <linearGradient id="authSparkFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="rgba(255,255,255,0.28)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)" />
                  </linearGradient>
                </defs>
                <path
                  d="M2 36 C28 34, 42 26, 62 28 C84 30, 98 14, 122 16 C144 18, 158 7, 178 4 L178 44 L2 44 Z"
                  fill="url(#authSparkFill)"
                />
                <motion.path
                  d="M2 36 C28 34, 42 26, 62 28 C84 30, 98 14, 122 16 C144 18, 158 7, 178 4"
                  stroke="#ffffff"
                  strokeWidth="2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, delay: 0.55, ease: [0.16, 1, 0.3, 1] }}
                />
                <motion.circle
                  cx="178"
                  cy="4"
                  r="3.5"
                  fill="#ffffff"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: [0, 1.3, 1], opacity: 1 }}
                  transition={{ delay: 1.85, duration: 0.4 }}
                />
              </svg>
              <div className="fit-hud-foot">
                <span>OVERLOAD ENGINE</span>
                <span>READY</span>
              </div>
            </SpotlightCard>
          </div>

          <motion.div
            className="fit-auth-telemetry"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.44, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="fit-telemetry-item">
              <span className="fit-telemetry-code">01</span>
              <span className="fit-telemetry-label">Adaptive Splits</span>
            </div>
            <div className="fit-telemetry-sep" />
            <div className="fit-telemetry-item">
              <span className="fit-telemetry-code">02</span>
              <span className="fit-telemetry-label">Progressive Overload</span>
            </div>
            <div className="fit-telemetry-sep" />
            <div className="fit-telemetry-item">
              <span className="fit-telemetry-code">03</span>
              <span className="fit-telemetry-label">Recovery Telemetry</span>
            </div>
          </motion.div>
        </div>
      </aside>

      {/* Mobile Header Banner */}
      <div className="fit-auth-mobile-banner">
        <img src={authHero} alt="" aria-hidden="true" />
        <BrandLockup />
        <div className="fit-auth-mobile-tagline">{stageHeadline} {stageHeadlineMuted}</div>
      </div>

      {/* Right Form Column */}
      <main className="fit-auth-panel">
        <motion.div
          key={title}
          className="fit-auth-form-container"
          initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="fit-auth-form-header">
            <h2 className="fit-auth-title">{title}</h2>
            <p className="fit-auth-subtitle">{subtitle}</p>
          </div>

          {children}
        </motion.div>
      </main>
    </div>
  );
}
