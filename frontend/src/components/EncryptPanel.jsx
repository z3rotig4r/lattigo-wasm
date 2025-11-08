/**
 * EncryptPanel Component
 * 데이터 암호화 UI
 */

import React, { useState } from 'react';
import { useFHE } from '../contexts/FHEContext';
import './EncryptPanel.css';

const EncryptPanel = () => {
  const { keysLoaded, encrypt, ciphertexts } = useFHE();
  
  const [value, setValue] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [lastEncrypted, setLastEncrypted] = useState(null);

  const handleEncrypt = async (e) => {
    e.preventDefault();
    setError(null);
    setLastEncrypted(null);

    const numValue = parseFloat(value);
    if (isNaN(numValue)) {
      setError('Please enter a valid number');
      return;
    }

    try {
      setLoading(true);
      const startTime = performance.now();
      
      const ciphertext = await encrypt(numValue);
      
      const endTime = performance.now();
      const duration = (endTime - startTime).toFixed(2);

      setLastEncrypted({
        value: numValue,
        size: ciphertext.length,
        time: duration
      });

      setValue('');
    } catch (err) {
      setError(`Encryption failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatBytes = (bytes) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="encrypt-panel">
      <h2>🔒 Encrypt Data</h2>

      {!keysLoaded ? (
        <div className="warning-box">
          ⚠️ Please load or generate keys first in the Key Management tab.
        </div>
      ) : (
        <>
          <form onSubmit={handleEncrypt} className="encrypt-form">
            <div className="form-group">
              <label htmlFor="value">Value to Encrypt</label>
              <input
                type="number"
                id="value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Enter a number (e.g., 42.5)"
                step="any"
                required
                disabled={loading}
              />
              <small>Enter any real number. It will be encrypted using CKKS scheme.</small>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading || !keysLoaded}>
              {loading ? '⏳ Encrypting...' : '🔒 Encrypt'}
            </button>
          </form>

          {lastEncrypted && (
            <div className="result-box success">
              <h3>✅ Encryption Successful</h3>
              <div className="result-info">
                <div className="result-item">
                  <span>Original Value:</span>
                  <span className="mono">{lastEncrypted.value}</span>
                </div>
                <div className="result-item">
                  <span>Ciphertext Size:</span>
                  <span className="mono">{formatBytes(lastEncrypted.size)}</span>
                </div>
                <div className="result-item">
                  <span>Encryption Time:</span>
                  <span className="mono">{lastEncrypted.time} ms</span>
                </div>
              </div>
              <p className="info-text">
                The ciphertext has been added to the memory store. You can use it for operations or decryption.
              </p>
            </div>
          )}

          {error && (
            <div className="message error">
              ❌ {error}
            </div>
          )}

          <div className="ciphertext-list">
            <h3>📦 Stored Ciphertexts ({ciphertexts.length})</h3>
            
            {ciphertexts.length === 0 ? (
              <p className="empty-text">No ciphertexts in memory. Encrypt some data to get started.</p>
            ) : (
              <div className="ciphertext-table">
                <table>
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Original Value</th>
                      <th>Size</th>
                      <th>Timestamp</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ciphertexts.slice().reverse().map((ct) => (
                      <tr key={ct.id}>
                        <td className="mono small">{ct.id.substring(0, 12)}...</td>
                        <td className="mono">{ct.value}</td>
                        <td className="mono">{formatBytes(ct.size)}</td>
                        <td>{formatTimestamp(ct.timestamp)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="info-box">
            <h4>ℹ️ About CKKS Encryption</h4>
            <ul>
              <li>CKKS is an approximate homomorphic encryption scheme for real numbers</li>
              <li>Encrypted data can be computed on without decryption</li>
              <li>Ciphertexts are stored in browser memory (not persistent)</li>
              <li>Typical ciphertext size: ~200-500 KB depending on parameters</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

export default EncryptPanel;
