import React, { useState } from 'react';
import { FHEProvider, useFHE } from './contexts/FHEContext';
import KeyManagement from './components/KeyManagement';
import EncryptPanel from './components/EncryptPanel';
import DecryptPanel from './components/DecryptPanel';
import OperationsPanel from './components/OperationsPanel';
import './App.css';

// IndexedDB 디버그 유틸리티 로드 (개발 환경에서만)
if (process.env.NODE_ENV === 'development') {
  import('./services/indexedDBDebug');
}

function AppContent() {
  const { wasmLoaded, wasmLoading, wasmError, params } = useFHE();
  const [activeTab, setActiveTab] = useState('keys');

  if (wasmLoading) {
    return (
      <div className="app loading">
        <div className="loading-container">
          <div className="spinner"></div>
          <h2>Loading Wasm Module...</h2>
          <p>Please wait while we initialize the FHE library.</p>
        </div>
      </div>
    );
  }

  if (wasmError) {
    return (
      <div className="app error">
        <div className="error-container">
          <h2>❌ Failed to Load Wasm Module</h2>
          <p className="error-message">{wasmError}</p>
          <button onClick={() => window.location.reload()} className="btn btn-primary">
            🔄 Reload Page
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>🔒 Lattigo-Wasm FHE Demo</h1>
        <p className="subtitle">Fully Homomorphic Encryption in Your Browser</p>
      </header>

      <div className="status-bar">
        <div className="status-item">
          <span className="status-label">Wasm Status:</span>
          <span className={`status-badge ${wasmLoaded ? 'success' : 'error'}`}>
            {wasmLoaded ? '✓ Loaded' : '✗ Not Loaded'}
          </span>
        </div>
        {params && (
          <>
            <div className="status-item">
              <span className="status-label">Scheme:</span>
              <span className="status-value">CKKS</span>
            </div>
            <div className="status-item">
              <span className="status-label">LogN:</span>
              <span className="status-value">{params.LogN}</span>
            </div>
            <div className="status-item">
              <span className="status-label">Max Slots:</span>
              <span className="status-value">{params.MaxSlots}</span>
            </div>
          </>
        )}
      </div>

      <div className="tabs">
        <button
          className={`tab ${activeTab === 'keys' ? 'active' : ''}`}
          onClick={() => setActiveTab('keys')}
        >
          🔑 Key Management
        </button>
        <button
          className={`tab ${activeTab === 'encrypt' ? 'active' : ''}`}
          onClick={() => setActiveTab('encrypt')}
        >
          🔒 Encrypt
        </button>
        <button
          className={`tab ${activeTab === 'decrypt' ? 'active' : ''}`}
          onClick={() => setActiveTab('decrypt')}
        >
          🔓 Decrypt
        </button>
        <button
          className={`tab ${activeTab === 'operations' ? 'active' : ''}`}
          onClick={() => setActiveTab('operations')}
        >
          ⚙️ Operations
        </button>
      </div>

      <main className="app-content">
        {activeTab === 'keys' && <KeyManagement />}
        {activeTab === 'encrypt' && <EncryptPanel />}
        {activeTab === 'decrypt' && <DecryptPanel />}
        {activeTab === 'operations' && <OperationsPanel />}
      </main>

      <footer className="app-footer">
        <p>
          Built with <a href="https://github.com/tuneinsight/lattigo" target="_blank" rel="noopener noreferrer">Lattigo v6</a> + 
          React + WebAssembly
        </p>
        <p className="footer-note">
          All cryptographic operations run locally in your browser. No data is sent to any server.
        </p>
      </footer>
    </div>
  );
}

function App() {
  return (
    <FHEProvider>
      <AppContent />
    </FHEProvider>
  );
}

export default App;
