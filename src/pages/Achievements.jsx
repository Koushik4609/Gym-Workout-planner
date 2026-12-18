import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useData } from '../contexts/DataContext';
import { SpotlightCard, SlidingTabs } from '../components/MotionPrimitives';

export default function Achievements() {
  const { profile, workouts, prs } = useData();
  const [filter, setFilter] = useState('All');

  const totalWorkouts = workouts?.length || profile?.totalWorkouts || 0;
  const totalVolume = (workouts || []).reduce((sum, w) => sum + (Number(w.volumeLifted) || 0), 0);
  const streak = profile?.streak || 0;
  const level = profile?.level || 1;
  const prCount = Object.values(prs || {}).filter(p => (Number(p?.current) || 0) > 0).length;
  const savedBadges = useMemo(() => profile?.badges || [], [profile?.badges]);

  const badges = useMemo(() => [
    {
      id: 'FIRST_WORKOUT',
      icon: '🏆',
      title: 'First Workout',
      desc: 'Complete your first logged session.',
      unlocked: totalWorkouts >= 1,
      progress: Math.min(totalWorkouts, 1),
      target: 1
    },
    {
      id: '7_DAY_STREAK',
      icon: '🔥',
      title: '7 Day Streak',
      desc: 'Train 7 consecutive days.',
      unlocked: streak >= 7 || savedBadges.includes('7_DAY_STREAK'),
      progress: Math.min(streak, 7),
      target: 7
    },
    {
      id: 'VOLUME_1000',
      icon: '💪',
      title: '1,000kg Lifter',
      desc: 'Lift 1,000kg cumulative volume.',
      unlocked: totalVolume >= 1000,
      progress: Math.min(totalVolume, 1000),
      target: 1000
    },
    {
      id: 'CONSISTENCY_30',
      icon: '⚡',
      title: 'Consistency Master',
      desc: 'Complete 30 total workouts.',
      unlocked: totalWorkouts >= 30,
      progress: Math.min(totalWorkouts, 30),
      target: 30
    },
    {
      id: 'ELITE_20',
      icon: '👑',
      title: 'Elite Athlete',
      desc: 'Reach Level 20.',
      unlocked: level >= 20,
      progress: Math.min(level, 20),
      target: 20
    },
    {
      id: 'PR_HUNTER',
      icon: '🎯',
      title: 'PR Hunter',
      desc: 'Set personal records on 4 major lifts.',
      unlocked: prCount >= 4 || savedBadges.includes('FIRST_PR'),
      progress: Math.min(prCount, 4),
      target: 4
    }
  ], [totalWorkouts, streak, savedBadges, totalVolume, level, prCount]);

  const filtered = badges.filter(b => {
    if (filter === 'Unlocked') return b.unlocked;
    if (filter === 'Locked') return !b.unlocked;
    return true;
  });

  return (
    <motion.div
      className="page-transition animate-fadeIn"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', fontWeight: 800, margin: 0 }}>Achievements</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', marginTop: 4 }}>
            {badges.filter(b => b.unlocked).length} of {badges.length} milestones unlocked
          </p>
        </div>

        <SlidingTabs
          tabs={['All', 'Unlocked', 'Locked']}
          activeTab={filter}
          onChange={setFilter}
          layoutId="achieve-tab-pill"
          ariaLabel="Filter achievements"
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 'var(--space-3)' }}>
        {filtered.map((badge, idx) => {
          const pct = Math.round((badge.progress / badge.target) * 100);
          return (
            <SpotlightCard
              key={badge.id}
              className="card glass-premium"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: badge.unlocked ? 1 : 0.72, y: 0 }}
              whileHover={{ y: -3 }}
              transition={{ duration: 0.28, delay: idx * 0.04, ease: [0.16, 1, 0.3, 1] }}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                justifyContent: 'space-between', gap: 10, padding: 'var(--space-5)',
                borderColor: badge.unlocked ? 'var(--border-secondary)' : 'var(--border-primary)'
              }}
            >
              <motion.div
                whileHover={{ scale: 1.12, rotate: badge.unlocked ? 6 : 0 }}
                style={{ fontSize: 36, filter: badge.unlocked ? 'none' : 'grayscale(100%)' }}
              >
                {badge.icon}
              </motion.div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.3 }}>{badge.title}</div>
                <div style={{ fontSize: 12, color: 'var(--text-tertiary)', lineHeight: 1.4, marginTop: 4 }}>{badge.desc}</div>
              </div>
              <div style={{ width: '100%' }}>
                <div className="progress-bar" style={{ height: 6 }}>
                  <motion.div
                    className="progress-bar-fill"
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.75, delay: idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, fontFamily: 'var(--font-mono)', color: 'var(--text-tertiary)', marginTop: 6 }}>
                  <span>{badge.unlocked ? 'Unlocked' : 'Locked'}</span>
                  <span>{badge.progress} / {badge.target}</span>
                </div>
              </div>
            </SpotlightCard>
          );
        })}
      </div>
    </motion.div>
  );
}
