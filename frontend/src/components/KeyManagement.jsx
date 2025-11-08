/**
 * KeyManagement Component
 * FHE 키 생성, 로드, 관리 UI
 */

import React, { useState } from 'react';
import { useFHE } from '../contexts/FHEContext';
import './KeyManagement.css';

const KeyManagement = () => {
  const { keys, keysLoaded, generateKeys, loadKeys, clearSensitiveData } = useFHE();
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [mode, setMode] = useState('generate'); // 'generate' or 'load'

  const handleGenerateKeys = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    // 비밀번호 검증
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    try {
      setLoading(true);
      await generateKeys(password);
      setSuccess('Keys generated and saved successfully!');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(`Failed to generate keys: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadKeys = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!password) {
      setError('Please enter your password');
      return;
    }

    try {
      setLoading(true);
      await loadKeys(password);
      setSuccess('Keys loaded successfully!');
      setPassword('');
    } catch (err) {
      setError(`Failed to load keys: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    clearSensitiveData();
    setPassword('');
    setConfirmPassword('');
    setError(null);
    setSuccess('Logged out successfully');
  };

  const formatBytes = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  return (
    <div className="key-management">
      <h2>🔑 Key Management</h2>

      {/* 키 상태 표시 */}
      {keysLoaded ? (
        <div className="key-status success">
          <h3>✅ Keys Loaded</h3>
          <div className="key-info">
            <div className="key-item">
              <span className="key-label">Secret Key:</span>
              <span className="key-value">{keys.secretKey ? formatBytes(keys.secretKey.length) : 'Not in memory'}</span>
            </div>
            <div className="key-item">
              <span className="key-label">Public Key:</span>
              <span className="key-value">{keys.publicKey ? formatBytes(keys.publicKey.length) : 'N/A'}</span>
            </div>
            <div className="key-item">
              <span className="key-label">Relinearization Key:</span>
              <span className="key-value">{keys.relinKey ? formatBytes(keys.relinKey.length) : 'N/A'}</span>
            </div>
            <div className="key-item">
              <span className="key-label">Galois Keys:</span>
              <span className="key-value">{keys.galoisKeys ? `${keys.galoisKeys.length} keys` : 'N/A'}</span>
            </div>
          </div>
          <button onClick={handleLogout} className="btn btn-danger">
            🚪 Logout (Clear Keys from Memory)
          </button>
        </div>
      ) : (
        <div className="key-status warning">
          <p>⚠️ No keys loaded. Generate new keys or load existing ones.</p>
        </div>
      )}

      {/* 키 생성/로드 폼 */}
      {!keysLoaded && (
        <div className="key-actions">
          <div className="mode-selector">
            <button
              className={`mode-btn ${mode === 'generate' ? 'active' : ''}`}
              onClick={() => setMode('generate')}
            >
              Generate New Keys
            </button>
            <button
              className={`mode-btn ${mode === 'load' ? 'active' : ''}`}
              onClick={() => setMode('load')}
            >
              Load Existing Keys
            </button>
          </div>

          {mode === 'generate' ? (
            <form onSubmit={handleGenerateKeys} className="key-form">
              <h3>Generate New Keys</h3>
              <p className="info-text">
                Create a new FHE key pair. Your secret key will be encrypted with this password before storage.
              </p>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  type="password"
                  id="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter a strong password"
                  required
                  minLength={8}
                />
              </div>

              <div className="form-group">
                <label htmlFor="confirm-password">Confirm Password</label>
                <input
                  type="password"
                  id="confirm-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  required
                  minLength={8}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? '⏳ Generating...' : '🔑 Generate Keys'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoadKeys} className="key-form">
              <h3>Load Existing Keys</h3>
              <p className="info-text">
                Load your encrypted secret key from storage. You must enter the correct password.
              </p>

              <div className="form-group">
                <label htmlFor="load-password">Password</label>
                <input
                  type="password"
                  id="load-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? '⏳ Loading...' : '🔓 Load Keys'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* 메시지 표시 */}
      {error && (
        <div className="message error">
          ❌ {error}
        </div>
      )}

      {success && (
        <div className="message success">
          ✅ {success}
        </div>
      )}

      {/* 보안 안내 */}
      <div className="security-notice">
        <h4>🔒 Security Notice</h4>
        <ul>
          <li>Your secret key is encrypted with AES-256-GCM before storage</li>
          <li>Password is derived using PBKDF2 with 100,000 iterations</li>
          <li>Secret key is cleared from memory after 5 minutes of inactivity</li>
          <li>Your password is never stored - you must enter it each time</li>
        </ul>
      </div>
    </div>
  );
};

export default KeyManagement;
