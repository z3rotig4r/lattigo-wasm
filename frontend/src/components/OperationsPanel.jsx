/**
 * OperationsPanel Component
 * FHE 연산 (덧셈, 곱셈, 회전, 켤레) UI
 */

import React, { useState } from 'react';
import { useFHE } from '../contexts/FHEContext';
import './OperationsPanel.css';

const OperationsPanel = () => {
  const { keysLoaded, ciphertexts, setCiphertexts, add, multiply, rotate, conjugate, decrypt } = useFHE();
  
  const [operation, setOperation] = useState('add');
  const [ct1Id, setCt1Id] = useState('');
  const [ct2Id, setCt2Id] = useState('');
  const [rotationAmount, setRotationAmount] = useState('1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const handleOperation = async (e) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    const ct1 = ciphertexts.find(ct => ct.id === ct1Id);
    if (!ct1) {
      setError('Please select the first ciphertext');
      return;
    }

    const ct2 = operation === 'add' || operation === 'multiply' 
      ? ciphertexts.find(ct => ct.id === ct2Id)
      : null;

    if ((operation === 'add' || operation === 'multiply') && !ct2) {
      setError('Please select the second ciphertext');
      return;
    }

    try {
      setLoading(true);
      const startTime = performance.now();
      
      let resultCt;
      let expectedValue;

      switch (operation) {
        case 'add':
          resultCt = await add(ct1.data, ct2.data);
          expectedValue = ct1.value + ct2.value;
          break;
        
        case 'multiply':
          resultCt = await multiply(ct1.data, ct2.data);
          expectedValue = ct1.value * ct2.value;
          break;
        
        case 'rotate':
          const rotation = parseInt(rotationAmount);
          resultCt = await rotate(ct1.data, rotation);
          expectedValue = ct1.value; // 회전은 값 변경 없음
          break;
        
        case 'conjugate':
          resultCt = await conjugate(ct1.data);
          expectedValue = ct1.value; // 실수는 켤레가 자기 자신
          break;
        
        default:
          throw new Error('Unknown operation');
      }

      const endTime = performance.now();
      const operationTime = (endTime - startTime).toFixed(2);

      // 결과 복호화
      const decStartTime = performance.now();
      const decrypted = await decrypt(resultCt);
      const decEndTime = performance.now();
      const decryptionTime = (decEndTime - decStartTime).toFixed(2);

      // 결과 암호문을 저장소에 추가
      const ctRecord = {
        id: `ct_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        data: resultCt,
        value: decrypted, // 복호화된 값 (테스트용)
        timestamp: Date.now(),
        size: resultCt.length,
        operation: operation
      };
      setCiphertexts(prev => [...prev, ctRecord]);

      setResult({
        operation,
        input1: ct1.value,
        input2: ct2 ? ct2.value : null,
        expected: expectedValue,
        actual: decrypted,
        error: Math.abs(expectedValue - decrypted),
        relativeError: Math.abs((expectedValue - decrypted) / expectedValue * 100),
        operationTime,
        decryptionTime,
        totalTime: (parseFloat(operationTime) + parseFloat(decryptionTime)).toFixed(2),
        newCtId: ctRecord.id
      });

    } catch (err) {
      setError(`Operation failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp) => {
    return new Date(timestamp).toLocaleTimeString();
  };

  const getOperationSymbol = (op) => {
    const symbols = {
      add: '+',
      multiply: '×',
      rotate: '↻',
      conjugate: '̄'
    };
    return symbols[op] || op;
  };

  return (
    <div className="operations-panel">
      <h2>⚙️ FHE Operations</h2>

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
          <form onSubmit={handleOperation} className="operations-form">
            <div className="form-group">
              <label htmlFor="operation">Operation</label>
              <select
                id="operation"
                value={operation}
                onChange={(e) => setOperation(e.target.value)}
                disabled={loading}
              >
                <option value="add">➕ Addition (ct1 + ct2)</option>
                <option value="multiply">✖️ Multiplication (ct1 × ct2)</option>
                <option value="rotate">↻ Rotation</option>
                <option value="conjugate">̄ Conjugation</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="ct1">First Ciphertext</label>
              <select
                id="ct1"
                value={ct1Id}
                onChange={(e) => setCt1Id(e.target.value)}
                required
                disabled={loading}
              >
                <option value="">-- Select ciphertext --</option>
                {ciphertexts.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.id.substring(0, 12)}... | Value: {ct.value} | {formatTimestamp(ct.timestamp)}
                  </option>
                ))}
              </select>
            </div>

            {(operation === 'add' || operation === 'multiply') && (
              <div className="form-group">
                <label htmlFor="ct2">Second Ciphertext</label>
                <select
                  id="ct2"
                  value={ct2Id}
                  onChange={(e) => setCt2Id(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">-- Select ciphertext --</option>
                  {ciphertexts.map((ct) => (
                    <option key={ct.id} value={ct.id}>
                      {ct.id.substring(0, 12)}... | Value: {ct.value} | {formatTimestamp(ct.timestamp)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {operation === 'rotate' && (
              <div className="form-group">
                <label htmlFor="rotation">Rotation Amount</label>
                <input
                  type="number"
                  id="rotation"
                  value={rotationAmount}
                  onChange={(e) => setRotationAmount(e.target.value)}
                  placeholder="e.g., 1 for one slot"
                  required
                  disabled={loading}
                />
                <small>Positive: rotate left, Negative: rotate right</small>
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? '⏳ Computing...' : `⚙️ Perform ${operation.charAt(0).toUpperCase() + operation.slice(1)}`}
            </button>
          </form>

          {result && (
            <div className="result-box success">
              <h3>✅ Operation Successful</h3>
              <div className="result-info">
                <div className="result-item">
                  <span>Operation:</span>
                  <span className="mono operation-badge">{result.operation.toUpperCase()}</span>
                </div>
                
                {result.operation === 'add' || result.operation === 'multiply' ? (
                  <>
                    <div className="result-item">
                      <span>Inputs:</span>
                      <span className="mono">{result.input1} {getOperationSymbol(result.operation)} {result.input2}</span>
                    </div>
                    <div className="result-item">
                      <span>Expected Result:</span>
                      <span className="mono">{result.expected}</span>
                    </div>
                  </>
                ) : (
                  <div className="result-item">
                    <span>Input:</span>
                    <span className="mono">{result.input1}</span>
                  </div>
                )}
                
                <div className="result-item">
                  <span>Actual Result:</span>
                  <span className="mono value-highlight">{result.actual}</span>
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
                  <span>Operation Time:</span>
                  <span className="mono">{result.operationTime} ms</span>
                </div>
                
                <div className="result-item">
                  <span>Decryption Time:</span>
                  <span className="mono">{result.decryptionTime} ms</span>
                </div>
                
                <div className="result-item">
                  <span>Total Time:</span>
                  <span className="mono time-highlight">{result.totalTime} ms</span>
                </div>
              </div>
              
              <p className="info-text">
                ✅ Result ciphertext saved with ID: <code>{result.newCtId.substring(0, 20)}...</code>
              </p>
            </div>
          )}

          {error && (
            <div className="message error">
              ❌ {error}
            </div>
          )}

          <div className="info-box">
            <h4>ℹ️ About FHE Operations</h4>
            <ul>
              <li><strong>Addition:</strong> Adds two encrypted numbers without decryption</li>
              <li><strong>Multiplication:</strong> Multiplies encrypted numbers (requires relinearization)</li>
              <li><strong>Rotation:</strong> Rotates slots in the ciphertext vector</li>
              <li><strong>Conjugation:</strong> Computes complex conjugate (useful for real number extraction)</li>
              <li>All operations preserve homomorphic properties</li>
              <li>Multiplication consumes one level (increases noise)</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
};

export default OperationsPanel;
