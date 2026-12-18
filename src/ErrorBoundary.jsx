import React from 'react';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            background: 'var(--bg-primary, #090a0d)',
            color: 'var(--text-primary, #f4f4f5)',
            fontFamily: 'var(--font-primary, sans-serif)'
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 480,
              background: 'var(--bg-card, #111318)',
              border: '1px solid var(--border-secondary, rgba(255,255,255,0.16))',
              borderRadius: 20,
              padding: 28
            }}
          >
            <h2 style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Something went wrong</h2>
            <p style={{ color: 'var(--text-tertiary, #a1a1aa)', fontSize: 14, lineHeight: 1.5, marginBottom: 20 }}>
              An unexpected error interrupted this screen. You can reload the app or return to your dashboard.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => window.location.reload()}
              >
                Reload App
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => { window.location.href = '/dashboard'; }}
              >
                Go to Dashboard
              </button>
            </div>
            {import.meta.env.DEV && this.state.error && (
              <details style={{ marginTop: 20, whiteSpace: 'pre-wrap', fontSize: 12, color: '#fca5a5' }}>
                <summary style={{ cursor: 'pointer' }}>Error Details</summary>
                <div style={{ marginTop: 8 }}>{this.state.error.toString()}</div>
                {this.state.errorInfo?.componentStack}
              </details>
            )}
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
