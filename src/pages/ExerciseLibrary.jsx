import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { exercises, EQUIPMENT_TYPES, DIFFICULTY_LEVELS, MUSCLE_GROUPS } from '../data/exercises';
import { useAuth } from '../contexts/AuthContext';
import { Search, Dumbbell, BarChart3, AlertCircle, Heart, BookmarkPlus, X, Plus, Folder, Trash2 } from 'lucide-react';
import ExerciseVisualizer from '../components/ExerciseVisualizer';
import { SlidingTabs } from '../components/MotionPrimitives';

function safeParseJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

const MUSCLE_COLORS = {
  Chest: 'badge-chest', Back: 'badge-back', Lats: 'badge-back', Shoulders: 'badge-shoulders',
  Biceps: 'badge-biceps', Triceps: 'badge-triceps', Forearms: 'badge-primary',
  Quads: 'badge-legs', Hamstrings: 'badge-legs', Glutes: 'badge-legs', Calves: 'badge-legs',
  Core: 'badge-abs'
};

export default function ExerciseLibrary() {
  const { currentUser } = useAuth();
  const favKey = `fitlife-favorites-${currentUser?.uid || 'guest'}`;
  const colKey = `fitlife-collections-${currentUser?.uid || 'guest'}`;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('All');
  const [selectedEquipment, setSelectedEquipment] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [selectedExercise, setSelectedExercise] = useState(null);

  const [favorites, setFavorites] = useState(() => safeParseJson(favKey, safeParseJson('fitlife-favorites', [])));
  const [collections, setCollections] = useState(() => safeParseJson(colKey, safeParseJson('fitlife-collections', [])));
  const [showCollectionModalFor, setShowCollectionModalFor] = useState(null);
  const [newCollectionName, setNewCollectionName] = useState('');

  useEffect(() => { localStorage.setItem(favKey, JSON.stringify(favorites)); }, [favorites, favKey]);
  useEffect(() => { localStorage.setItem(colKey, JSON.stringify(collections)); }, [collections, colKey]);

  useEffect(() => {
    const hasModal = Boolean(selectedExercise || showCollectionModalFor);
    if (!hasModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setSelectedExercise(null);
        setShowCollectionModalFor(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedExercise, showCollectionModalFor]);

  const toggleFavorite = (e, id) => {
    e.stopPropagation();
    setFavorites(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
  };

  const handleCreateCollection = () => {
    if (!newCollectionName.trim()) return;
    setCollections(prev => [...prev, { id: Date.now().toString(), name: newCollectionName.trim(), exercises: [showCollectionModalFor] }]);
    setNewCollectionName('');
    setShowCollectionModalFor(null);
  };

  const handleDeleteCollection = (collectionId) => {
    setCollections(prev => prev.filter(c => c.id !== collectionId));
  };

  const toggleInCollection = (collectionId, exerciseId) => {
    setCollections(prev => prev.map(c => {
      if (c.id !== collectionId) return c;
      const has = c.exercises.includes(exerciseId);
      return { ...c, exercises: has ? c.exercises.filter(id => id !== exerciseId) : [...c.exercises, exerciseId] };
    }));
  };

  const FILTER_TABS = ['All', 'Favorites', 'Collections', ...MUSCLE_GROUPS];
  const collectionExerciseIds = new Set(collections.flatMap(c => c.exercises || []));

  const filtered = exercises.filter(ex => {
    if (selectedMuscle === 'Favorites' && !favorites.includes(ex.id)) return false;
    if (selectedMuscle === 'Collections' && !collectionExerciseIds.has(ex.id)) return false;
    if (!['All', 'Favorites', 'Collections'].includes(selectedMuscle) && ex.muscleGroup !== selectedMuscle) return false;
    if (searchQuery && !ex.name.toLowerCase().includes(searchQuery.toLowerCase()) && !ex.muscleGroup.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (selectedEquipment !== 'All' && !ex.equipment.includes(selectedEquipment)) return false;
    if (selectedDifficulty !== 'All' && ex.difficulty !== selectedDifficulty) return false;
    return true;
  });

  return (
    <div className="animate-fadeIn page-transition exercise-lib-container">
      <style>{`
        .exercise-lib-container, .exercise-lib-container * {
          box-sizing: border-box;
        }
        .exercise-lib-container {
          display: flex;
          flex-direction: column;
          gap: var(--space-4);
          width: 100%;
          max-width: 100%;
          overflow-x: hidden;
        }
        .ex-header-title {
          font-family: var(--font-display);
          font-weight: 800;
          font-size: var(--text-2xl);
          margin: 0;
        }
        .ex-header-subtitle {
          color: var(--text-secondary);
          font-size: var(--text-sm);
          margin-top: 4px;
        }
        .ex-card {
          width: 100%;
          padding: var(--space-4);
          cursor: pointer;
        }
        .ex-filter-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: var(--space-3);
          width: 100%;
        }
        .ex-card-title {
          font-family: var(--font-display);
          font-weight: 700;
          font-size: 15px;
          flex: 1;
          min-width: 0;
          margin: 0;
        }
        .ex-search-wrap, .ex-tabs-wrap, .ex-list-container {
          width: 100%;
          max-width: 100%;
        }
        
        @media (max-width: 768px) {
          .exercise-lib-container {
            gap: 12px;
          }
          .ex-header-title {
            font-size: 22px;
          }
          .ex-header-subtitle {
            margin-top: 0;
            font-size: 13px;
            font-weight: 500;
          }
          .ex-search-input {
            height: 40px !important;
            min-height: 40px !important;
          }
          .ex-filter-row {
            gap: 8px;
          }
          .ex-filter-select {
            height: 40px !important;
            min-height: 40px !important;
            font-size: 14px !important;
            padding: 0 12px !important;
          }
          .ex-card {
            padding: 12px 14px;
            border-radius: 16px;
          }
          .ex-card-title {
            font-size: 14px;
          }
          .ex-list-container {
            gap: 10px !important;
          }
        }
      `}</style>

      {/* ── Header ── */}
      <div>
        <h1 className="ex-header-title">Exercise Library</h1>
        <p className="ex-header-subtitle">{filtered.length} exercises available</p>
      </div>

      {/* ── Search Bar — full width ── */}
      <div className="ex-search-wrap" style={{ position: 'relative', width: '100%' }}>
        <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-tertiary)' }} />
        <input
          className="input ex-search-input"
          placeholder="Search exercises..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          style={{ width: '100%', paddingLeft: 42, fontSize: 16 }}
        />
      </div>

      {/* ── Filter Selects — 2-col row ── */}
      <div className="ex-filter-row">
        <select className="input select ex-filter-select" value={selectedEquipment} onChange={e => setSelectedEquipment(e.target.value)} style={{ width: '100%' }}>
          <option value="All">All Equipment</option>
          {EQUIPMENT_TYPES.map(eq => <option key={eq}>{eq}</option>)}
        </select>
        <select className="input select ex-filter-select" value={selectedDifficulty} onChange={e => setSelectedDifficulty(e.target.value)} style={{ width: '100%' }}>
          <option value="All">All Levels</option>
          {DIFFICULTY_LEVELS.map(d => <option key={d}>{d}</option>)}
        </select>
      </div>

      {/* ── Muscle Group Tabs — horizontal scroll ── */}
      <div style={{ marginBottom: 'var(--space-2)' }}>
        <SlidingTabs
          tabs={FILTER_TABS.map(tab => ({
            key: tab,
            label: tab === 'Favorites'
              ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Heart size={13} fill="currentColor" /> Fav</span>
              : tab
          }))}
          activeTab={selectedMuscle}
          onChange={setSelectedMuscle}
          layoutId="exercise-filter-pill"
          ariaLabel="Filter exercises by muscle group"
        />
      </div>

      {/* ── Collections Summary when Collections Tab Active ── */}
      {selectedMuscle === 'Collections' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {collections.length === 0 ? (
            <div className="card" style={{ padding: 'var(--space-5)', textAlign: 'center', color: 'var(--text-tertiary)' }}>
              No saved collections yet. Tap the bookmark icon on any exercise to create one.
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {collections.map(c => (
                <div key={c.id} className="badge badge-secondary" style={{ padding: '6px 12px', gap: 8, fontSize: 12, textTransform: 'none' }}>
                  <Folder size={13} />
                  <span>{c.name} ({c.exercises.length})</span>
                  <button
                    type="button"
                    aria-label={`Delete collection ${c.name}`}
                    onClick={() => handleDeleteCollection(c.id)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-tertiary)', cursor: 'pointer', display: 'inline-flex', padding: 0 }}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Exercise List — single column ── */}
      <div className="ex-list-container" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {filtered.map(ex => (
          <div
            key={ex.id}
            className="card glass-premium card-interactive ex-card"
            onClick={() => setSelectedExercise(ex)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
              <h3 className="ex-card-title">{ex.name}</h3>
              <div style={{ display: 'flex', gap: 2, flexShrink: 0, margin: '-4px -4px 0 0' }}>
                <button
                  className="btn btn-ghost btn-icon"
                  onClick={(e) => { e.stopPropagation(); setShowCollectionModalFor(ex.id); }}
                  style={{ width: 32, height: 32 }}
                >
                  <BookmarkPlus size={14} color="var(--text-tertiary)" />
                </button>
                <button
                  className="btn btn-ghost btn-icon"
                  onClick={(e) => toggleFavorite(e, ex.id)}
                  style={{ width: 32, height: 32 }}
                >
                  <Heart size={14} color={favorites.includes(ex.id) ? 'var(--brand-danger)' : 'var(--text-tertiary)'} fill={favorites.includes(ex.id) ? 'var(--brand-danger)' : 'transparent'} />
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
              <span className={`badge ${MUSCLE_COLORS[ex.muscleGroup] || 'badge-primary'}`}>{ex.muscleGroup}</span>
              <span className="badge badge-secondary" style={{ fontSize: 9 }}>{ex.exerciseType}</span>
            </div>

            <div style={{ display: 'flex', gap: 12, color: 'var(--text-secondary)', fontSize: 11 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Dumbbell size={11} /> {ex.equipment.join(', ')}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><BarChart3 size={11} /> {ex.difficulty}</span>
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="card" style={{ padding: 'var(--space-8)', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🔍</div>
          <h3>No exercises found</h3>
          <p style={{ color: 'var(--text-tertiary)' }}>Try adjusting your filters or search query.</p>
        </div>
      )}

      {/* ── EXERCISE DETAIL MODAL — full screen on mobile ── */}
      {selectedExercise && createPortal(
        <div onClick={() => setSelectedExercise(null)} role="dialog" aria-modal="true" aria-label={selectedExercise.name} style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(4px)', zIndex: 9999, display: 'flex',
          alignItems: 'flex-end', justifyContent: 'center'
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            background: 'var(--bg-primary)', width: '100%', maxWidth: 680, maxHeight: '92vh',
            overflowY: 'auto', WebkitOverflowScrolling: 'touch',
            borderRadius: 'var(--radius-xl) var(--radius-xl) 0 0', position: 'relative'
          }}>
            {/* Drag handle */}
            <div style={{ display: 'flex', justifyContent: 'center', padding: '12px 0 4px' }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--border-secondary)' }} />
            </div>

            {/* Sticky header */}
            <div style={{
              position: 'sticky', top: 0, background: 'var(--bg-primary)', zIndex: 10,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '8px var(--space-5) var(--space-3)', borderBottom: '1px solid var(--border-primary)'
            }}>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)' }}>{selectedExercise.name}</h2>
              <button type="button" className="btn btn-ghost btn-icon" aria-label="Close modal" onClick={() => setSelectedExercise(null)} style={{ width: 36, height: 36 }}><X size={20} /></button>
            </div>

            <div style={{ padding: 'var(--space-4) var(--space-5) var(--space-8)', display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
              {/* Video */}
              <ExerciseVisualizer exerciseId={selectedExercise.id} exerciseName={selectedExercise.name} />

              {/* Instructions */}
              <div>
                <h4 style={{ marginBottom: 'var(--space-3)', fontSize: 14, fontWeight: 700 }}>Instructions</h4>
                <ol style={{ paddingLeft: 'var(--space-4)', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', lineHeight: 1.7 }}>
                  {(selectedExercise.instructions || []).map((step, i) => <li key={i} style={{ marginBottom: 8 }}>{step}</li>)}
                </ol>

                {selectedExercise.proTips && selectedExercise.proTips.length > 0 && (
                  <div style={{ padding: 'var(--space-3) var(--space-4)', background: 'rgba(245,158,11,0.08)', borderLeft: '3px solid var(--brand-warning)', borderRadius: '0 var(--radius-md) var(--radius-md) 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)', marginTop: 'var(--space-4)' }}>
                    💡 <strong>Pro Tips:</strong>
                    <ul style={{ paddingLeft: 'var(--space-4)', margin: '8px 0 0 0' }}>
                      {selectedExercise.proTips.map((tip, i) => <li key={i}>{tip}</li>)}
                    </ul>
                  </div>
                )}
              </div>

              {/* Common Mistakes */}
              <div>
                <h4 style={{ marginBottom: 'var(--space-3)', fontSize: 14, fontWeight: 700 }}>Common Mistakes</h4>
                <div style={{ padding: 'var(--space-3) var(--space-4)', background: 'rgba(239,68,68,0.04)', borderLeft: '3px solid var(--brand-danger)', borderRadius: '0 var(--radius-md) var(--radius-md) 0', fontSize: 'var(--text-sm)', color: 'var(--text-secondary)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--brand-danger)', fontWeight: 700, marginBottom: 8 }}>
                    <AlertCircle size={14} /> Avoid these:
                  </div>
                  <ul style={{ paddingLeft: 'var(--space-4)', margin: 0 }}>
                    {(selectedExercise.commonMistakes || []).map((m, i) => <li key={i} style={{ marginBottom: 4 }}>{m}</li>)}
                  </ul>
                </div>
              </div>

              {/* Recommended Sets */}
              <div className="card glass-premium" style={{ padding: 'var(--space-4)' }}>
                <h4 style={{ fontSize: 14, fontWeight: 700, marginBottom: 'var(--space-3)' }}>Recommended Sets</h4>
                {[
                  { label: 'Muscle Gain', val: selectedExercise.setsRecommendation?.muscleGain || '3 sets of 8-12' },
                  { label: 'Strength', val: selectedExercise.setsRecommendation?.strength || '4 sets of 3-5' },
                  { label: 'Fat Loss', val: selectedExercise.setsRecommendation?.fatLoss || '3 sets of 12-15' },
                ].map((r, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: i < 2 ? 8 : 0, fontSize: 'var(--text-sm)' }}>
                    <span style={{ color: 'var(--text-tertiary)' }}>{r.label}:</span>
                    <strong>{r.val}</strong>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>, document.body
      )}

      {/* ── COLLECTION MODAL ── */}
      {showCollectionModalFor && createPortal(
        <div onClick={() => setShowCollectionModalFor(null)} role="dialog" aria-modal="true" aria-label="Save to Collection" style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)',
          backdropFilter: 'blur(4px)', zIndex: 10000, display: 'flex',
          alignItems: 'flex-end', justifyContent: 'center'
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: '100%', maxWidth: 540, background: 'var(--bg-primary)',
            borderRadius: 'var(--radius-xl) var(--radius-xl) 0 0',
            padding: 'var(--space-5) var(--space-5) var(--space-8)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--space-4)' }}>
              <div style={{ width: 36, height: 4, borderRadius: 2, background: 'var(--border-secondary)' }} />
            </div>
            <h3 style={{ marginTop: 0, marginBottom: 'var(--space-4)', fontFamily: 'var(--font-display)' }}>Save to Collection</h3>

            <div style={{ maxHeight: 250, overflowY: 'auto', marginBottom: 'var(--space-4)' }}>
              {collections.length === 0 ? (
                <p style={{ color: 'var(--text-tertiary)', fontSize: 'var(--text-sm)' }}>No collections yet.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {collections.map(c => {
                    const inCollection = c.exercises.includes(showCollectionModalFor);
                    return (
                      <div key={c.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3) 0', borderBottom: '1px solid var(--border-primary)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <Folder size={16} color="var(--brand-primary)" />
                          <span>{c.name}</span>
                          <span className="badge badge-secondary" style={{ fontSize: 10 }}>{c.exercises.length}</span>
                        </div>
                        <button
                          className={`btn btn-sm ${inCollection ? 'btn-outline' : 'btn-primary'}`}
                          onClick={() => toggleInCollection(c.id, showCollectionModalFor)}
                        >
                          {inCollection ? 'Remove' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                placeholder="New collection name..."
                value={newCollectionName}
                onChange={e => setNewCollectionName(e.target.value)}
                style={{ flex: 1, fontSize: 15 }}
              />
              <button className="btn btn-primary" onClick={handleCreateCollection} disabled={!newCollectionName.trim()}>
                <Plus size={16} /> Create
              </button>
            </div>
          </div>
        </div>, document.body
      )}
    </div>
  );
}
