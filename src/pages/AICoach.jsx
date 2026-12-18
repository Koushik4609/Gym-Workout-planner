import { useState, useRef, useEffect, useCallback } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useData } from '../contexts/DataContext';
import './AICoach.css';
import { chatWithCoachAI } from '../services/aiService';
import { Bot, Send, Mic, MicOff, Trash2, Sparkles, Menu, Clock, Trophy, Activity, TrendingUp, TrendingDown, Flame } from 'lucide-react';

/* ─────────────────────────────────────────────────────────────
   Prompt library
───────────────────────────────────────────────────────────── */
const CATEGORIES = [
  {
    label: '🏋️ Workout',
    prompts: [
      'How many sets per muscle per week?',
      'Best push/pull/legs split?',
      'What is progressive overload?',
      'How long should I rest between sets?',
    ],
  },
  {
    label: '🥗 Nutrition',
    prompts: [
      'How much protein do I need daily?',
      'Best evidence-based supplements?',
      'Healthy high-protein meal ideas',
      'Should I eat before or after gym?',
    ],
  },
  {
    label: '📈 Bulking',
    prompts: [
      'How do I lean bulk correctly?',
      'Optimal calorie surplus for muscle?',
      'How fast should I gain weight?',
      'Best foods for a clean bulk?',
    ],
  },
  {
    label: '🔥 Cutting',
    prompts: [
      'How to lose fat without losing muscle?',
      'What calorie deficit is safe?',
      'High protein cutting diet plan?',
      'Should I do cardio when cutting?',
    ],
  },
  {
    label: '🔄 Recovery',
    prompts: [
      'How to reduce DOMS?',
      'Best stretches for flexibility?',
      'How much sleep do I need to grow?',
      'Active recovery ideas?',
    ],
  },
];

const INITIAL_MESSAGE = {
  id: 'init',
  role: 'ai',
  text:
    "Hey! 💪 I'm your **FitLife AI Coach**.\n\nI can help you with:\n• 🏋️ **Workout plans**\n• 🥗 **Nutrition & Macros**\n• 📈 **Bulking & Cutting**\n• 🔄 **Recovery & Sleep**\n\nPick a topic below or ask me anything!",
};

/* ─────────────────────────────────────────────────────────────
   Markdown-lite renderer (bold, newlines)
───────────────────────────────────────────────────────────── */
function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderText(text) {
  return escapeHtml(String(text || ''))
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/_(.*?)_/g, '<em>$1</em>')
    .replace(/\n/g, '<br/>');
}

/* ─────────────────────────────────────────────────────────────
   Component
───────────────────────────────────────────────────────────── */
export default function AICoach() {
  const { timelineEvents, profile } = useData();
  const [currentTab, setCurrentTab] = useState('chat'); // 'chat' | 'timeline'
  const [messages, setMessages] = useState(() => {
    try {
      const saved = localStorage.getItem('aicoach-messages-v3');
      return saved ? JSON.parse(saved) : [INITIAL_MESSAGE];
    } catch {
      return [INITIAL_MESSAGE];
    }
  });

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [activeCategory, setActiveCategory] = useState(CATEGORIES[0].label);
  const [isListening, setIsListening] = useState(false);
  const [showCategories, setShowCategories] = useState(false);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const recognitionRef = useRef(null);
  const rafRef = useRef(null);
  const { setSidebarOpen } = useOutletContext() || {};

  /* Persist messages */
  useEffect(() => {
    try {
      localStorage.setItem('aicoach-messages-v3', JSON.stringify(messages));
    } catch { /* ignore quota */ }
  }, [messages]);

  /* Auto-scroll to bottom whenever messages or typing state changes */
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isTyping]);

  /* Textarea auto-grow */
  const handleInput = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
  };

  useEffect(() => {
    if (!input && inputRef.current) {
      inputRef.current.style.height = '44px';
    }
  }, [input]);

  /* ── Send message ── */
  const handleSend = useCallback(async (text) => {
    const content = (text ?? input).trim();
    if (!content || isTyping) return;

    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: content };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsTyping(true);
    setShowCategories(false);

    try {
      const apiHistory = nextMessages.map((m) => ({
        role: m.role === 'ai' ? 'assistant' : 'user',
        content: m.text,
      }));

      const response = await chatWithCoachAI(apiHistory, profile);
      const aiId = `a-${Date.now()}`;

      /* Typewriter effect */
      setIsTyping(false);
      setMessages((prev) => [...prev, { id: aiId, role: 'ai', text: '' }]);

      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      let i = 0;
      const CHUNK = 4;
      const tick = () => {
        i = Math.min(i + CHUNK, response.length);
        setMessages((prev) =>
          prev.map((m) => (m.id === aiId ? { ...m, text: response.slice(0, i) } : m))
        );
        if (i < response.length) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          rafRef.current = null;
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      setIsTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'ai',
          text: `Sorry, I couldn't connect. Please check your internet and try again.\n\n_${err.message}_`,
        },
      ]);
    }
  }, [input, isTyping, messages, profile]);

  /* ── Enter key ── */
  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  /* ── Voice input ── */
  function toggleVoice() {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert('Voice input is not supported in this browser.');
      return;
    }
    const rec = new SR();
    recognitionRef.current = rec;
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;

    let base = input ? input + ' ' : '';

    rec.onstart = () => setIsListening(true);
    rec.onresult = (e) => {
      let interim = '';
      let final = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else interim += e.results[i][0].transcript;
      }
      if (final) base += final + ' ';
      setInput(base + interim);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    rec.start();
  }

  /* ── Clear chat ── */
  function handleClear() {
    if (window.confirm('Clear all conversation history?')) {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      try { recognitionRef.current?.stop?.(); } catch { /* ignore */ }
      setMessages([INITIAL_MESSAGE]);
      localStorage.removeItem('aicoach-messages-v3');
    }
  }

  const activePrompts = CATEGORIES.find((c) => c.label === activeCategory)?.prompts ?? [];

  return (
    <div className="aicoach-wrapper">
      {/* ── Header ── */}
      <div className="aicoach-header">
        <div className="aicoach-header-left">
          {setSidebarOpen && (
            <button className="aicoach-hamburger" onClick={() => setSidebarOpen(prev => !prev)}>
              <Menu size={24} />
            </button>
          )}
          <div className="aicoach-header-brand">
            <div className="aicoach-avatar-container">
              <div className="aicoach-avatar-ring"></div>
              <div className="aicoach-avatar">
                <Bot size={18} />
              </div>
            </div>
            <div className="aicoach-header-info">
              <h1 className="aicoach-title">FitLife AI Coach</h1>
              <div className="aicoach-status">
                <span className="status-dot"></span>
                Online & Ready
              </div>
            </div>
          </div>
        </div>
        <button className="aicoach-action-btn" onClick={handleClear} aria-label="Clear Chat" style={{ opacity: currentTab === 'chat' ? 1 : 0, pointerEvents: currentTab === 'chat' ? 'auto' : 'none' }}>
          <Trash2 size={18} />
        </button>
      </div>

      <div style={{ display: 'flex', padding: '0 16px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)', gap: 16 }}>
        <button 
          onClick={() => setCurrentTab('chat')}
          style={{ flex: 1, padding: '12px 0', background: 'none', border: 'none', borderBottom: currentTab === 'chat' ? '2px solid var(--brand-primary)' : '2px solid transparent', color: currentTab === 'chat' ? 'var(--text-primary)' : 'var(--text-tertiary)', fontWeight: 600, fontSize: 15, cursor: 'pointer', transition: '0.2s' }}>
          Chat
        </button>
        <button 
          onClick={() => setCurrentTab('timeline')}
          style={{ flex: 1, padding: '12px 0', background: 'none', border: 'none', borderBottom: currentTab === 'timeline' ? '2px solid var(--brand-primary)' : '2px solid transparent', color: currentTab === 'timeline' ? 'var(--text-primary)' : 'var(--text-tertiary)', fontWeight: 600, fontSize: 15, cursor: 'pointer', transition: '0.2s' }}>
          AI Timeline
        </button>
      </div>

      {currentTab === 'chat' ? (
        <>
          {/* ── Chat Scroll Area ── */}
          <div className="aicoach-chat-area">
        <div className="aicoach-messages-list">
          {messages.map((msg) => (
            <div key={msg.id} className={`aicoach-message-wrapper ${msg.role}`}>
              {msg.role === 'ai' && (
                <div className="aicoach-msg-avatar">
                  <Bot size={14} />
                </div>
              )}
              <div className="aicoach-bubble-container">
                <div 
                  className="aicoach-bubble" 
                  dangerouslySetInnerHTML={{ __html: renderText(msg.text) }} 
                />
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="aicoach-message-wrapper ai">
              <div className="aicoach-msg-avatar">
                <Bot size={14} />
              </div>
              <div className="aicoach-bubble-container">
                <div className="aicoach-bubble">
                  <div className="typing-indicator">
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                    <span className="typing-dot"></span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── Prompts Bar ── */}
          {(messages.length === 1 || showCategories) && (
            <div className="aicoach-prompts-container">
              <div className="aicoach-category-tabs">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat.label}
                    className={`aicoach-tab ${activeCategory === cat.label ? 'active' : ''}`}
                    onClick={() => setActiveCategory(cat.label)}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="aicoach-prompts-grid">
                {activePrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    className="aicoach-prompt-btn"
                    onClick={() => handleSend(prompt)}
                    disabled={isTyping}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div ref={bottomRef} style={{ height: 1 }} />
        </div>
      </div>

      {/* ── Floating Input Composer ── */}
      <div className="aicoach-composer-wrapper">
        <div className="aicoach-composer-inner">
          <div className="aicoach-composer-left">
            <button
              className={`aicoach-icon-btn ${showCategories ? 'active' : ''}`}
              onClick={() => setShowCategories(!showCategories)}
              title="Toggle Prompts"
              disabled={isTyping}
            >
              <Sparkles size={20} />
            </button>
          </div>

          <textarea
            ref={inputRef}
            className="aicoach-textarea"
            placeholder={isListening ? 'Listening...' : 'Message AI Coach...'}
            value={input}
            onChange={handleInput}
            onKeyDown={handleKeyDown}
            disabled={isTyping}
            rows={1}
          />

          <div className="aicoach-composer-right">
            {input.trim() ? (
              <button
                className="aicoach-icon-btn send-btn"
                onClick={() => handleSend()}
                disabled={isTyping}
              >
                <Send size={18} />
              </button>
            ) : (
              <button
                className={`aicoach-icon-btn ${isListening ? 'active' : ''}`}
                onClick={toggleVoice}
                disabled={isTyping}
              >
                {isListening ? <MicOff size={20} /> : <Mic size={20} />}
              </button>
            )}
          </div>
        </div>
      </div>
      </>
      ) : (
        /* ── AI Timeline ── */
        <div style={{ flex: 1, overflowY: 'auto', padding: '24px 16px', background: 'var(--bg-primary)' }}>
          {(!timelineEvents || timelineEvents.length === 0) ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-secondary)' }}>
              <Clock size={48} style={{ margin: '0 auto 16px auto', opacity: 0.2 }} />
              <p>No timeline events yet.</p>
              <p style={{ fontSize: 13, opacity: 0.7, marginTop: 8 }}>Log a workout or update your weight to generate intelligent insights here.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {timelineEvents.map((event, idx) => {
                let Icon = Sparkles;
                let bgColor = 'var(--bg-secondary)';
                let iconColor = 'var(--text-primary)';
                
                if (event.type === 'PR' || event.title?.includes('Record')) {
                  Icon = Trophy;
                  bgColor = 'rgba(245, 158, 11, 0.1)';
                  iconColor = 'var(--brand-warning)';
                } else if (event.type === 'WARNING' || event.icon === 'Activity') {
                  Icon = Activity;
                  bgColor = 'rgba(239, 68, 68, 0.1)';
                  iconColor = 'var(--brand-danger)';
                } else if (event.icon === 'TrendingUp') {
                  Icon = TrendingUp;
                  bgColor = 'rgba(16, 185, 129, 0.1)';
                  iconColor = 'var(--brand-success)';
                } else if (event.icon === 'TrendingDown') {
                  Icon = TrendingDown;
                  bgColor = 'rgba(16, 185, 129, 0.1)';
                  iconColor = 'var(--brand-success)';
                } else if (event.icon === 'Flame') {
                  Icon = Flame;
                  bgColor = 'rgba(245, 158, 11, 0.1)';
                  iconColor = 'var(--brand-warning)';
                }

                return (
                  <div key={event.id || idx} style={{
                    background: 'var(--bg-secondary)',
                    borderRadius: 16,
                    padding: 20,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
                    border: '1px solid var(--border-primary)',
                    position: 'relative',
                    overflow: 'hidden'
                  }}>
                    <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, width: 4, background: iconColor }} />
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                      <div style={{ background: bgColor, color: iconColor, width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon size={24} />
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                          <h4 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{event.title}</h4>
                          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
                            {(() => {
                              const d = new Date(event.createdAt || event.date);
                              return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                            })()}
                          </span>
                        </div>
                        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                          {event.body}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
