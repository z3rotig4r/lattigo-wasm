/**
 * FHE Context
 * 전역 FHE 상태 관리 (Wasm, 키, 암호문 등)
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import wasmLoader from '../services/wasmLoader';
import cryptoService from '../services/cryptoService';
import indexedDBService from '../services/indexedDBService';

const FHEContext = createContext();

export const useFHE = () => {
  const context = useContext(FHEContext);
  if (!context) {
    throw new Error('useFHE must be used within FHEProvider');
  }
  return context;
};

export const FHEProvider = ({ children }) => {
  // Wasm 로딩 상태
  const [wasmLoaded, setWasmLoaded] = useState(false);
  const [wasmLoading, setWasmLoading] = useState(true);
  const [wasmError, setWasmError] = useState(null);

  // 키 상태
  const [keys, setKeys] = useState({
    secretKey: null,      // Uint8Array (메모리에만 임시 저장)
    publicKey: null,      // Uint8Array
    relinKey: null,       // Uint8Array
    galoisKeys: null,     // Array<Uint8Array>
    rotationKeys: null,   // Array<Uint8Array>
    conjugationKey: null  // Uint8Array
  });

  const [keysLoaded, setKeysLoaded] = useState(false);

  // 암호문 저장소 (메모리)
  const [ciphertexts, setCiphertexts] = useState([]);

  // CKKS 파라미터
  const [params, setParams] = useState(null);

  // Idle timeout 관리
  const idleTimeoutRef = useRef(null);
  const IDLE_TIMEOUT = 5 * 60 * 1000; // 5분

  // Wasm 모듈 로드
  useEffect(() => {
    const loadWasm = async () => {
      try {
        setWasmLoading(true);
        setWasmError(null);
        
        await wasmLoader.load();
        
        // 파라미터 정보 가져오기
        const paramsInfo = await wasmLoader.getParamsInfo();
        setParams(paramsInfo);
        
        setWasmLoaded(true);
        console.log('✅ Wasm loaded in FHEContext');
      } catch (error) {
        console.error('❌ Failed to load Wasm:', error);
        setWasmError(error.message);
      } finally {
        setWasmLoading(false);
      }
    };

    loadWasm();
  }, []);

  /**
   * 민감한 데이터를 메모리에서 제거
   */
  const clearSensitiveData = useCallback(() => {
    setKeys(prev => ({
      ...prev,
      secretKey: null
    }));
    setKeysLoaded(false);
    setCiphertexts([]);

    console.log('🧹 Sensitive data cleared from memory');
  }, []);

  // Idle timeout 리셋
  const resetIdleTimeout = useCallback(() => {
    if (idleTimeoutRef.current) {
      clearTimeout(idleTimeoutRef.current);
    }

    idleTimeoutRef.current = setTimeout(() => {
      console.log('⏱️ Idle timeout: Clearing sensitive data from memory');
      clearSensitiveData();
    }, IDLE_TIMEOUT);
  }, [IDLE_TIMEOUT, clearSensitiveData]);

  // 사용자 활동 감지 (키보드, 마우스)
  useEffect(() => {
    if (!keysLoaded) return;

    const handleActivity = () => resetIdleTimeout();

    window.addEventListener('mousedown', handleActivity);
    window.addEventListener('keydown', handleActivity);
    window.addEventListener('touchstart', handleActivity);

    resetIdleTimeout();

    return () => {
      window.removeEventListener('mousedown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      if (idleTimeoutRef.current) {
        clearTimeout(idleTimeoutRef.current);
      }
    };
  }, [keysLoaded, resetIdleTimeout]);

  /**
   * FHE 키 생성
   * @param {string} password 키 암호화용 비밀번호
   * @returns {Promise<void>}
   */
  const generateKeys = useCallback(async (password) => {
    if (!wasmLoaded) {
      throw new Error('Wasm module not loaded');
    }

    try {
      console.log('🔑 Generating FHE keys...');

      // 모든 키 한번에 생성
      const result = await wasmLoader.callFunction('fheGenAllKeys');

      const newKeys = {
        secretKey: result.secretKey,
        publicKey: result.publicKey,
        relinKey: result.relinearizationKey,
        galoisKeys: Array.from(result.galoisKeys)
      };

      // Public Key를 IndexedDB에 저장 (평문)
      const pkBase64 = cryptoService._arrayBufferToBase64(newKeys.publicKey);
      await indexedDBService.saveKey('pk', 'public', pkBase64, {
        size: newKeys.publicKey.length,
        timestamp: Date.now()
      });

      // Secret Key를 암호화하여 IndexedDB에 저장
      const encryptedSk = await cryptoService.encrypt(newKeys.secretKey, password);
      const skSerialized = cryptoService.serializeEncrypted(
        encryptedSk.encrypted,
        encryptedSk.salt,
        encryptedSk.iv
      );
      await indexedDBService.saveKey('sk', 'secret', skSerialized, {
        size: newKeys.secretKey.length,
        encrypted: true
      });

      // Relinearization Key 저장
      const rlkBase64 = cryptoService._arrayBufferToBase64(newKeys.relinKey);
      await indexedDBService.saveKey('rlk', 'relinearization', rlkBase64, {
        size: newKeys.relinKey.length
      });

      // Galois Keys 저장
      for (let i = 0; i < newKeys.galoisKeys.length; i++) {
        const gkBase64 = cryptoService._arrayBufferToBase64(newKeys.galoisKeys[i]);
        await indexedDBService.saveKey(`gk_${i}`, 'galois', gkBase64, {
          index: i,
          size: newKeys.galoisKeys[i].length
        });
      }

      setKeys(newKeys);
      setKeysLoaded(true);

      console.log('✅ Keys generated and saved');
      return newKeys;
    } catch (error) {
      console.error('❌ Key generation failed:', error);
      throw error;
    }
  }, [wasmLoaded]);

  /**
   * 저장된 키 로드
   * @param {string} password 복호화용 비밀번호
   * @returns {Promise<void>}
   */
  const loadKeys = useCallback(async (password) => {
    if (!wasmLoaded) {
      throw new Error('Wasm module not loaded');
    }

    try {
      console.log('🔓 Loading keys from IndexedDB...');

      // Secret Key 로드 및 복호화
      const skRecord = await indexedDBService.loadKey('sk');
      if (!skRecord) {
        throw new Error('Secret key not found in storage');
      }

      const { encrypted, salt, iv } = cryptoService.deserializeEncrypted(skRecord.data);
      const secretKey = await cryptoService.decrypt(encrypted, password, salt, iv);

      // Public Key 로드
      const pkRecord = await indexedDBService.loadKey('pk');
      if (!pkRecord) {
        throw new Error('Public key not found in storage');
      }
      const publicKey = cryptoService._base64ToArrayBuffer(pkRecord.data);

      // Relinearization Key 로드
      const rlkRecord = await indexedDBService.loadKey('rlk');
      const relinKey = rlkRecord ? cryptoService._base64ToArrayBuffer(rlkRecord.data) : null;

      // Galois Keys 로드
      const galoisKeys = [];
      let i = 0;
      while (true) {
        const gkRecord = await indexedDBService.loadKey(`gk_${i}`);
        if (!gkRecord) break;
        galoisKeys.push(cryptoService._base64ToArrayBuffer(gkRecord.data));
        i++;
      }

      setKeys({
        secretKey,
        publicKey,
        relinKey,
        galoisKeys: galoisKeys.length > 0 ? galoisKeys : null,
        rotationKeys: null,
        conjugationKey: null
      });
      setKeysLoaded(true);

      console.log('✅ Keys loaded successfully');
    } catch (error) {
      console.error('❌ Failed to load keys:', error);
      throw error;
    }
  }, [wasmLoaded]);

  /**
   * 데이터 암호화
   * @param {number} value 암호화할 값
   * @returns {Promise<Uint8Array>}
   */
  const encrypt = useCallback(async (value) => {
    if (!keys.publicKey) {
      throw new Error('Public key not available');
    }

    try {
      const ciphertext = await wasmLoader.callFunction('fheEncrypt', keys.publicKey, value);
      
      // 암호문을 메모리 저장소에 추가
      const ctRecord = {
        id: `ct_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        data: ciphertext,
        value: value, // 원본 값 (테스트용)
        timestamp: Date.now(),
        size: ciphertext.length
      };

      setCiphertexts(prev => [...prev, ctRecord]);

      return ciphertext;
    } catch (error) {
      console.error('❌ Encryption failed:', error);
      throw error;
    }
  }, [keys.publicKey]);

  /**
   * 데이터 복호화
   * @param {Uint8Array} ciphertext 암호문
   * @returns {Promise<number>}
   */
  const decrypt = useCallback(async (ciphertext) => {
    if (!keys.secretKey) {
      throw new Error('Secret key not available. Please load keys first.');
    }

    try {
      const plaintext = await wasmLoader.callFunction('fheDecrypt', keys.secretKey, ciphertext);
      
      // Idle timeout 리셋
      resetIdleTimeout();

      return plaintext;
    } catch (error) {
      console.error('❌ Decryption failed:', error);
      throw error;
    }
  }, [keys.secretKey, resetIdleTimeout]);

  /**
   * FHE 덧셈
   */
  const add = useCallback(async (ct1, ct2) => {
    try {
      return await wasmLoader.callFunction('fheAdd', ct1, ct2);
    } catch (error) {
      console.error('❌ Addition failed:', error);
      throw error;
    }
  }, []);

  /**
   * FHE 곱셈
   */
  const multiply = useCallback(async (ct1, ct2) => {
    if (!keys.relinKey) {
      throw new Error('Relinearization key not available');
    }

    try {
      return await wasmLoader.callFunction('fheMul', ct1, ct2, keys.relinKey);
    } catch (error) {
      console.error('❌ Multiplication failed:', error);
      throw error;
    }
  }, [keys.relinKey]);

  /**
   * FHE 회전
   */
  const rotate = useCallback(async (ct, rotation, galoisKeyIndex = 0) => {
    if (!keys.galoisKeys || keys.galoisKeys.length === 0) {
      throw new Error('Galois keys not available');
    }

    try {
      const galoisKey = keys.galoisKeys[galoisKeyIndex];
      return await wasmLoader.callFunction('fheRotate', ct, rotation, galoisKey);
    } catch (error) {
      console.error('❌ Rotation failed:', error);
      throw error;
    }
  }, [keys.galoisKeys]);

  /**
   * FHE 켤레
   */
  const conjugate = useCallback(async (ct, galoisKeyIndex = 0) => {
    if (!keys.galoisKeys || keys.galoisKeys.length === 0) {
      throw new Error('Galois keys not available');
    }

    try {
      const galoisKey = keys.galoisKeys[galoisKeyIndex];
      return await wasmLoader.callFunction('fheConjugate', ct, galoisKey);
    } catch (error) {
      console.error('❌ Conjugation failed:', error);
      throw error;
    }
  }, [keys.galoisKeys]);

  const value = {
    // 상태
    wasmLoaded,
    wasmLoading,
    wasmError,
    keys,
    keysLoaded,
    ciphertexts,
    params,

    // 함수
    generateKeys,
    loadKeys,
    clearSensitiveData,
    encrypt,
    decrypt,
    add,
    multiply,
    rotate,
    conjugate,
    
    // 유틸리티
    setCiphertexts
  };

  return <FHEContext.Provider value={value}>{children}</FHEContext.Provider>;
};

export default FHEContext;
