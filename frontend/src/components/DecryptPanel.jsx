/**
 * DecryptPanel Component
 * 암호문 복호화 UI
 */

import React, { useState } from 'react';
import { useFHE } from '../contexts/FHEContext';
import './DecryptPanel.css';

const DecryptPanel = () => {
  const { keysLoaded, decrypt, ciphertexts } = useFHE();
  
  const [selectedCtId, setSelectedCtId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleDecrypt = async (e) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!selectedCtId) {
      setError('Please select a ciphertext to decrypt');
      return;
    }

    const selectedCt = ciphertexts.find(ct => ct.id === selectedCtId);
    if (!selectedCt) {
      setError('Selected ciphertext not found');
      return;
    }

    try {
      setLoading(true);
      const startTime = performance.now();
      
      const decrypted = await decrypt(selectedCt.data);
      
      const endTime = performance.now();
      const duration = (endTime - startTime).toFixed(2);

      setResult({
        original: selectedCt.value,
        decrypted: decrypted,
        time: duration,
        error: Math.abs(selectedCt.value - decrypted),
        relativeError: Math.abs((selectedCt.value - decrypted) / selectedCt.value * 100)
      });
    } catch (err) {
      setError(`Decryption failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  return (
    <div className="decrypt-panel">
      <h2>🔓 Decrypt Data</h2>

      {!keysLoaded ? (
        <div className="warning-box">
          ⚠️ Please load or generate keys first in the Key Management tab.
        </div>
      ) : ciphertexts.length === 0 ? (
        <div className="warning-box">
          ⚠️ No ciphertexts available. Please encrypt some data first in the Encrypt tab.
        </div>
      ) : (
        <>
          <form onSubmit={handleDecrypt} className="decrypt-form">
            <div className="form-group">
              <label htmlFor="ciphertext">Select Ciphertext</label>
              <select
                id="ciphertext"
                value={selectedCtId}
                onChange={(e) => setSelectedCtId(e.target.value)}
                required
                disabled={loading}
              >
                <option value="">-- Choose a ciphertext --</option>
                {ciphertexts.slice().reverse().map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.id.substring(0, 12)}... | Original: {ct.value} | {formatTimestamp(ct.timestamp)}
                  </option>
                ))}
              </select>
              <small>
                Select a ciphertext from the list. Original values are shown for testing purposes only.
              </small>
            </div>

            <button type="submit" className="btn btn-primary" disabled={loading || !keysLoaded || !selectedCtId}>
              {loading ? '⏳ Decrypting...' : '🔓 Decrypt'}
            </button>
          </form>

          {result && (
            <div className="result-box success">
              <h3>✅ Decryption Successful</h3>
              <div className="result-info">
                <div className="result-item">
                  <span>Original Value:</span>
                  <span className="mono">{result.original}</span>
                </div>
                <div className="result-item">
                  <span>Decrypted Value:</span>
                  <span className="mono value-highlight">{result.decrypted}</span>
                </div>
                <div className="result-item">
                  <span>Absolute Error:</span>
                  <span className={`mono ${result.error < 0.1 ? 'error-good' : 'error-bad'}`}>
                    {result.error.toExponential(4)}
                  </span>
                </div>
                <div className="result-item">
                  <span>Relative Error:</span>
                  <span className={`mono ${result.relativeError < 0.1 ? 'error-good' : 'error-bad'}`}>
                    {result.relativeError.toFixed(6)}%
                  </span>
                </div>
                <div className="result-item">
                  <span>Decryption Time:</span>
                  <span className="mono">{result.time} ms</span>
                </div>
              </div>
              
              {result.relativeError < 0.1 ? (
                <p className="info-text success">
                  ✅ Excellent accuracy! The relative error is less than 0.1%.
                </p>
              ) : result.relativeError < 1 ? (
                <p className="info-text warning">
                  ⚠️ Acceptable accuracy. Relative error is {result.relativeError.toFixed(3)}%.
                </p>
              ) : (
                <p className="info-text error">
                  ❌ High error detected! This may indicate an issue with the encryption/decryption process.
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="message error">
              ❌ {error}
            </div>
          )}

          <div className="info-box">
            <h4>ℹ️ About CKKS Decryption</h4>
            <ul>
              <li>CKKS is an approximate scheme, so small errors are expected</li>
              <li>Typical relative error: &lt; 0.001% for fresh ciphertexts</li>
              <li>Error accumulates with operations (addition, multiplication)</li>
              <li>Decryption requires your secret key which is loaded in memory</li>
              <li>Secret key will be cleared after 5 minutes of inactivity</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

export default DecryptPanel;
