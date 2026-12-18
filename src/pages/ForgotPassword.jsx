import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, Mail } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import AuthShell from '../components/Auth/AuthShell';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { resetPassword } = useAuth();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await resetPassword(email);
      setSuccess(true);
    } catch {
      setError('Failed to send reset email. Please check your email address.');
    }
    setLoading(false);
  }

  return (
    <AuthShell
      stageHeadline="Reset access."
      stageHeadlineMuted="Back to training."
      stageSubtext="We will send a secure link to your inbox so you can pick up right where you left off."
      title="Reset password"
      subtitle={
        success
          ? 'Check your inbox for your password reset link.'
          : "Enter your email and we'll send you a reset link."
      }
    >
      {error && (
        <div className="fit-auth-error" role="alert">
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{error}</span>
        </div>
      )}

      {success ? (
        <div
          style={{
            padding: '22px',
            borderRadius: '12px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            textAlign: 'center'
          }}
        >
          <CheckCircle2 size={38} color="#30D158" style={{ margin: '0 auto 12px' }} />
          <p style={{ color: '#e4e4e7', fontSize: 14, lineHeight: 1.55, marginBottom: 20 }}>
            Password reset email sent to <strong>{email}</strong>. Follow the link in your inbox to set a new password.
          </p>
          <Link to="/login" className="fit-btn-primary" style={{ textDecoration: 'none' }}>
            <ArrowLeft size={16} /> Back to sign in
          </Link>
        </div>
      ) : (
        <form className="fit-auth-form" onSubmit={handleSubmit}>
          <div className="fit-field">
            <label htmlFor="reset-email">Email</label>
            <div className="fit-input-box">
              <Mail size={16} className="fit-input-icon" />
              <input
                id="reset-email"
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

          <button type="submit" className="fit-btn-primary" disabled={loading}>
            {loading ? (
              <span
                className="spinner"
                style={{ width: 18, height: 18, borderWidth: 2, borderColor: '#090a0d transparent' }}
              />
            ) : (
              <>
                Send reset link <ArrowRight size={16} />
              </>
            )}
          </button>
        </form>
      )}

      <div className="fit-auth-footer">
        Remembered your password?
        <Link to="/login">Sign in</Link>
      </div>
    </AuthShell>
  );
}
