import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { loginAdmin } from '../api.js';
import { useApp } from '../context/AppContext.jsx';

export default function Login() {
  const { saveAuth } = useApp();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginAdmin(email, password);
      saveAuth({ token: res.token, user: res.user });
      navigate('/admin');
    } catch (err) {
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container main-content" style={{ maxWidth: 520 }}>
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: '1.5rem' }}>
          Hospital & System Admin Login
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
          Authorized hospital coordinators can update bed counts, ambulance readiness, and emergency acceptance status.
        </p>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 14 }}>
            <label htmlFor="admin-email" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@demo.local"
            />
          </div>

          <div style={{ marginBottom: 16 }}>
            <label htmlFor="admin-password" style={{ display: 'block', fontWeight: 600, marginBottom: 4 }}>
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="alert alert-info" style={{ marginTop: 18, marginBottom: 0 }}>
          <strong>Demo Credentials (Change in production):</strong>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18, fontSize: '0.86rem' }}>
            <li>
              Super Admin: <code>admin@demo.local</code> / <code>Admin@12345</code>
            </li>
            <li>
              Hospital Admin (Hospital #1): <code>admin.hosp1@demo.local</code> / <code>Admin@12345</code>
            </li>
            <li>
              Hospital Admin (Hospital #4): <code>admin.hosp2@demo.local</code> / <code>Admin@12345</code>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
