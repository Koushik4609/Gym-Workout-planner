import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import AuthShell, { GoogleIcon } from '../components/Auth/AuthShell';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { signup, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    if (password !== confirmPassword) {
      return setError('Passwords do not match.');
    }
    if (password.length < 6) {
      return setError('Password must be at least 6 characters.');
    }
    setError('');
    setLoading(true);
    try {
      await signup(email, password, name);
      navigate('/profile');
    } catch (err) {
      setError(
        err.message?.includes('email-already-in-use')
          ? 'This email is already registered.'
          : 'Failed to create account. Please try again.'
      );
    }
    setLoading(false);
  }

  async function handleGoogleSignup() {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
      navigate('/profile');
    } catch {
      setError('Google Sign-Up failed or was cancelled.');
    }
    setLoading(false);
  }

  return (
    <AuthShell
      stageHeadline="Start strong."
      stageHeadlineMuted="Stay consistent."
      stageSubtext="Build a personalized training schedule, log every lift, and watch your numbers climb."
      title="Create account"
      subtitle="Set up your account to start your training block."
    >
      {error && (
        <div className="fit-auth-error" role="alert">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      <form className="fit-auth-form" onSubmit={handleSubmit}>
        <div className="fit-field">
          <label htmlFor="signup-name">Full name</label>
          <div className="fit-input-box">
            <User size={16} className="fit-input-icon" />
            <input
              id="signup-name"
              type="text"
              className="fit-input"
              placeholder="Alex Johnson"
              autoComplete="name"
              value={name}
              onChange={e => setName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="fit-field">
          <label htmlFor="signup-email">Email</label>
          <div className="fit-input-box">
            <Mail size={16} className="fit-input-icon" />
            <input
              id="signup-email"
              type="email"
              className="fit-input"
              placeholder="you@example.com"
              autoComplete="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="fit-field">
          <label htmlFor="signup-password">Password</label>
          <div className="fit-input-box">
            <Lock size={16} className="fit-input-icon" />
            <input
              id="signup-password"
              type={showPassword ? 'text' : 'password'}
              className="fit-input"
              placeholder="At least 6 characters"
              autoComplete="new-password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(v => !v)}
              className="fit-eye-btn"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div className="fit-field">
          <label htmlFor="signup-confirm">Confirm password</label>
          <div className="fit-input-box">
            <Lock size={16} className="fit-input-icon" />
            <input
              id="signup-confirm"
              type={showPassword ? 'text' : 'password'}
              className="fit-input"
              placeholder="Re-enter your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              required
            />
          </div>
        </div>

        <button type="submit" className="fit-btn-primary" disabled={loading}>
          {loading ? (
            <span
              className="spinner"
              style={{ width: 18, height: 18, borderWidth: 2, borderColor: '#090a0d transparent' }}
            />
          ) : (
            <>
              Create account <ArrowRight size={16} />
            </>
          )}
        </button>

        <div className="fit-divider">
          <span>or</span>
        </div>

        <button
          type="button"
          className="fit-btn-google"
          disabled={loading}
          onClick={handleGoogleSignup}
        >
          <GoogleIcon />
          Continue with Google
        </button>
      </form>

      <div className="fit-auth-footer">
        Already have an account?
        <Link to="/login">Sign in</Link>
      </div>
    </AuthShell>
  );
}
