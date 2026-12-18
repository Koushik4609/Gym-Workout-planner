import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Star, X } from 'lucide-react';

export default function CelebrationModal() {
  const [celebrationData, setCelebrationData] = useState(null);

  useEffect(() => {
    const handleCelebration = (e) => {
      setCelebrationData(e.detail);
    };

    window.addEventListener('celebrationTriggered', handleCelebration);
    return () => window.removeEventListener('celebrationTriggered', handleCelebration);
  }, []);

  useEffect(() => {
    if (!celebrationData) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setCelebrationData(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [celebrationData]);

  return (
    <AnimatePresence>
      {celebrationData && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCelebrationData(null)}
          role="dialog"
          aria-modal="true"
          aria-label="New Record Celebration"
          style={{
            position: 'fixed', inset: 0, zIndex: 9999,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(10px)'
          }}
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: 'spring', damping: 18 }}
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-card)',
              borderRadius: 28,
              padding: 32,
              maxWidth: 400,
              width: '90%',
              textAlign: 'center',
              boxShadow: 'var(--shadow-lg)',
              border: '1px solid var(--brand-warning)',
              position: 'relative'
            }}
          >
            <button
              type="button"
              onClick={() => setCelebrationData(null)}
              aria-label="Close celebration modal"
              style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: '1px solid transparent', borderRadius: 8, padding: 4, color: 'var(--text-secondary)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
            >
              <X size={22} />
            </button>

            <div style={{
              width: 76, height: 76, borderRadius: '50%', background: 'var(--gradient-warning)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 20px auto', boxShadow: '0 10px 20px rgba(245, 158, 11, 0.35)'
            }}>
              <Trophy size={38} color="#090a0d" />
            </div>

            <h2 style={{ fontSize: 28, margin: '0 0 8px 0', fontFamily: 'var(--font-display)' }}>New Record!</h2>

            {celebrationData.prs?.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <h4 style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>Personal Records</h4>
                {celebrationData.prs.map((pr, i) => (
                  <div key={i} style={{
                    background: 'var(--bg-tertiary)', padding: '12px 16px', borderRadius: 16,
                    display: 'flex', justifyContent: 'space-between', marginBottom: 8
                  }}>
                    <span style={{ fontWeight: 600 }}>{pr.lift}</span>
                    <span style={{ color: 'var(--brand-success)', fontWeight: 800 }}>{pr.newPR}kg</span>
                  </div>
                ))}
              </div>
            )}

            {celebrationData.badges?.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <h4 style={{ color: 'var(--text-secondary)', marginBottom: 12 }}>Achievements Unlocked</h4>
                {celebrationData.badges.map((badge, i) => (
                  <div key={i} style={{
                    background: 'var(--brand-primary)', color: 'var(--brand-on-primary)', padding: '12px 16px', borderRadius: 16,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 8
                  }}>
                    <Star size={18} />
                    <span style={{ fontWeight: 700 }}>{badge}</span>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary w-full"
              style={{ marginTop: 28 }}
              onClick={() => setCelebrationData(null)}
            >
              Awesome!
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
