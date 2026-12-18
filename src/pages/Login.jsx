import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import AuthShell, { GoogleIcon } from '../components/Auth/AuthShell';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, loginWithGoogle } = useAuth();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(
        err.message?.includes('invalid')
          ? 'Invalid email or password.'
          : 'Failed to sign in. Check your credentials.'
      );
    }
    setLoading(false);
  }

  async function handleGoogleLogin() {
    setError('');
    setLoading(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const code = err?.code || '';
      setError(
        code === 'auth/popup-blocked'
          ? 'Popup was blocked by your browser. Please allow popups and try again.'
          : code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request'
            ? 'Sign-in was cancelled. Please try again.'
            : code === 'auth/unauthorized-domain'
              ? 'This domain is not authorized in Firebase.'
              : 'Google sign-in failed. Please try again.'
      );
    }
    setLoading(false);
  }

  return (
    <AuthShell
      stageHeadline="Show up."
      stageHeadlineMuted="Put in the work."
      stageSubtext="Structured training splits, progressive overload, and recovery tracking in one focused log."
      title="Sign in"
      subtitle="Welcome back. Enter your details to get to your training plan."
    >
      {error && (
        <div className="fit-auth-error" role="alert">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      <form className="fit-auth-form" onSubmit={handleSubmit}>
        <div className="fit-field">
          <label htmlFor="login-email">Email</label>
          <div className="fit-input-box">
            <Mail size={16} className="fit-input-icon" />
            <input
              id="login-email"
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
          <div className="fit-field-label-row">
            <label htmlFor="login-password">Password</label>
            <Link to="/forgot-password" className="fit-field-link">
              Forgot password?
            </Link>
          </div>
          <div className="fit-input-box">
            <Lock size={16} className="fit-input-icon" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              className="fit-input"
              placeholder="Enter your password"
              autoComplete="current-password"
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

        <button type="submit" className="fit-btn-primary" disabled={loading}>
          {loading ? (
            <span
              className="spinner"
              style={{ width: 18, height: 18, borderWidth: 2, borderColor: '#090a0d transparent' }}
            />
          ) : (
            <>
              Sign in <ArrowRight size={16} />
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
          onClick={handleGoogleLogin}
        >
          <GoogleIcon />
          Continue with Google
        </button>
      </form>

      <div className="fit-auth-footer">
        Don&apos;t have an account?
        <Link to="/signup">Create one</Link>
      </div>
    </AuthShell>
  );
}
