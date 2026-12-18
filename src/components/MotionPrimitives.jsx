import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'framer-motion';

/**
 * Cursor-tracking 3D-tilt & radial spotlight surface with optional rotating 1px border beam.
 */
export function SpotlightCard({
  children,
  className = '',
  style,
  onClick,
  as = 'div',
  tilt = false,
  beam = false,
  ...rest
}) {
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rotateX = useSpring(rawRx, { stiffness: 220, damping: 24 });
  const rotateY = useSpring(rawRy, { stiffness: 220, damping: 24 });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    e.currentTarget.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
    if (tilt) {
      rawRx.set((0.5 - py) * 4.5);
      rawRy.set((px - 0.5) * 4.5);
    }
  };

  const handleMouseLeave = () => {
    if (tilt) {
      rawRx.set(0);
      rawRy.set(0);
    }
  };

  const Component = motion[as] || motion.div;
  const tiltStyle = tilt
    ? { transformPerspective: 1000, rotateX, rotateY, ...style }
    : style;

  return (
    <Component
      className={`spotlight-surface ${beam ? 'border-beam-card' : ''} ${className}`.trim()}
      style={tiltStyle}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      {...rest}
    >
      {beam && <span className="border-beam-ring" aria-hidden="true" />}
      {children}
    </Component>
  );
}

/**
 * Subtle magnetic button with spring pull and tap compression.
 */
export function MagneticButton({
  children,
  className = '',
  style,
  onClick,
  disabled = false,
  strength = 0.22,
  type = 'button',
  ...rest
}) {
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 320, damping: 20 });
  const y = useSpring(rawY, { stiffness: 320, damping: 20 });

  const handleMove = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    rawX.set(Math.max(-10, Math.min(10, dx * strength)));
    rawY.set(Math.max(-6, Math.min(6, dy * strength)));
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      type={type}
      disabled={disabled}
      className={`magnetic-btn ${className}`.trim()}
      style={{ x, y, ...style }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      onClick={onClick}
      {...rest}
    >
      {children}
    </motion.button>
  );
}

/**
 * Word-by-word masked reveal with blur-to-sharp settle.
 */
export function KineticText({
  text = '',
  className = '',
  delay = 0,
  stagger = 0.055,
  as = 'span'
}) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const Wrapper = as;

  return (
    <Wrapper className={className} style={{ display: 'inline-flex', flexWrap: 'wrap', gap: '0.26em' }}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom' }}>
          <motion.span
            style={{ display: 'inline-block' }}
            initial={{ y: '108%', opacity: 0, filter: 'blur(6px)' }}
            animate={{ y: '0%', opacity: 1, filter: 'blur(0px)' }}
            transition={{
              duration: 0.62,
              delay: delay + idx * stagger,
              ease: [0.16, 1, 0.3, 1]
            }}
          >
            {word}
          </motion.span>
        </span>
      ))}
    </Wrapper>
  );
}

/**
 * Spring-animated numeric counter with tabular alignment.
 */
export function AnimatedNumber({ value = 0, duration = 0.65, suffix = '', prefix = '' }) {
  const numeric = Number(value) || 0;
  const spring = useSpring(numeric, { stiffness: 120, damping: 22, mass: duration });
  const [display, setDisplay] = useState(() => Math.round(numeric));

  useEffect(() => {
    spring.set(numeric);
  }, [numeric, spring]);

  useEffect(() => {
    const unsubscribe = spring.on('change', (latest) => {
      setDisplay(Math.round(latest));
    });
    return unsubscribe;
  }, [spring]);

  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      {prefix}{display.toLocaleString()}{suffix}
    </span>
  );
}

/**
 * Dual-ring telemetry gauge with rotating precision outer dial and animated arc.
 */
export function RadialGauge({
  value = 0,
  size = 90,
  strokeWidth = 6,
  color = 'var(--brand-success)',
  trackColor = 'var(--border-primary)',
  label = 'Ready'
}) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const outerR = size / 2 - 2;
  const radius = (size - strokeWidth) / 2 - 5;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={outerR}
          fill="none"
          stroke="var(--border-secondary)"
          strokeWidth="1"
          strokeDasharray="3 6"
          style={{ transformOrigin: `${size / 2}px ${size / 2}px` }}
          animate={{ rotate: 360 }}
          transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        />
        <g style={{ transform: 'rotate(-90deg)', transformOrigin: `${size / 2}px ${size / 2}px` }}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.05, ease: [0.16, 1, 0.3, 1] }}
          />
        </g>
      </svg>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          lineHeight: 1.05
        }}
      >
        <span style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 800, color, fontVariantNumeric: 'tabular-nums' }}>
          <AnimatedNumber value={clamped} suffix="%" />
        </span>
        {label && (
          <span style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--text-tertiary)', marginTop: 2 }}>
            {label}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Shared-layout animated sliding tab control.
 */
export function SlidingTabs({
  tabs,
  activeTab,
  onChange,
  layoutId = 'sliding-tab-pill',
  ariaLabel = 'Tabs',
  className = ''
}) {
  return (
    <div className={`sliding-tabs ${className}`.trim()} role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const key = typeof tab === 'string' ? tab : tab.key;
        const label = typeof tab === 'string' ? tab : tab.label;
        const isActive = activeTab === key;
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(key)}
            className={`sliding-tab ${isActive ? 'active' : ''}`}
          >
            {isActive && (
              <motion.span
                layoutId={layoutId}
                className="sliding-tab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              />
            )}
            <span className="sliding-tab-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
