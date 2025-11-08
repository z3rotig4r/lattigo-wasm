/**
 * IndexedDB 서비스
 * 암호화된 FHE 키를 안전하게 저장/로드합니다.
 */

const DB_NAME = 'lattigo-fhe-db';
const DB_VERSION = 1;
const STORE_NAME = 'fhe-keys';

class IndexedDBService {
  constructor() {
    this.db = null;
    this.initPromise = null;
  }

  /**
   * IndexedDB 초기화
   * @returns {Promise<IDBDatabase>}
   */
  async init() {
    if (this.db) {
      return this.db;
    }

    if (this.initPromise) {
      return this.initPromise;
    }

    this.initPromise = this._openDatabase();
    this.db = await this.initPromise;
    return this.db;
  }

  /**
   * 데이터베이스 열기 및 스키마 생성
   * @private
   */
  _openDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onerror = () => {
        console.error('❌ Failed to open IndexedDB:', request.error);
        reject(new Error('Failed to open IndexedDB'));
      };

      request.onsuccess = () => {
        console.log('✅ IndexedDB opened successfully');
        resolve(request.result);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // 'fhe-keys' 스토어 생성
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const objectStore = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          
          // 인덱스 생성
          objectStore.createIndex('timestamp', 'timestamp', { unique: false });
          objectStore.createIndex('keyType', 'keyType', { unique: false });

          console.log('📦 Created object store:', STORE_NAME);
        }
      };
    });
  }

  /**
   * 암호화된 키 저장
   * @param {string} keyId 키 식별자 (예: 'sk', 'pk', 'rlk')
   * @param {string} keyType 키 타입 (예: 'secret', 'public', 'relinearization')
   * @param {string} encryptedData Base64 인코딩된 암호화 데이터
   * @param {Object} metadata 추가 메타데이터
   * @returns {Promise<void>}
   */
  async saveKey(keyId, keyType, encryptedData, metadata = {}) {
    try {
      await this.init();

      const transaction = this.db.transaction([STORE_NAME], 'readwrite');
      const objectStore = transaction.objectStore(STORE_NAME);

      const keyRecord = {
        id: keyId,
        keyType: keyType,
        data: encryptedData,
        timestamp: Date.now(),
        metadata: metadata
      };

      const request = objectStore.put(keyRecord);

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          console.log(`✅ Key saved: ${keyId}`);
          resolve();
        };

        request.onerror = () => {
          console.error(`❌ Failed to save key ${keyId}:`, request.error);
          reject(new Error(`Failed to save key: ${keyId}`));
        };
      });
    } catch (error) {
      console.error('❌ Save key error:', error);
      throw error;
    }
  }

  /**
   * 암호화된 키 로드
   * @param {string} keyId 키 식별자
   * @returns {Promise<{keyType: string, data: string, timestamp: number, metadata: Object} | null>}
   */
  async loadKey(keyId) {
    try {
      await this.init();

      const transaction = this.db.transaction([STORE_NAME], 'readonly');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.get(keyId);

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          if (request.result) {
            console.log(`✅ Key loaded: ${keyId}`);
            resolve(request.result);
          } else {
            console.log(`ℹ️ Key not found: ${keyId}`);
            resolve(null);
          }
        };

        request.onerror = () => {
          console.error(`❌ Failed to load key ${keyId}:`, request.error);
          reject(new Error(`Failed to load key: ${keyId}`));
        };
      });
    } catch (error) {
      console.error('❌ Load key error:', error);
      throw error;
    }
  }

  /**
   * 키 삭제
   * @param {string} keyId 키 식별자
   * @returns {Promise<void>}
   */
  async deleteKey(keyId) {
    try {
      await this.init();

      const transaction = this.db.transaction([STORE_NAME], 'readwrite');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.delete(keyId);

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          console.log(`✅ Key deleted: ${keyId}`);
          resolve();
        };

        request.onerror = () => {
          console.error(`❌ Failed to delete key ${keyId}:`, request.error);
          reject(new Error(`Failed to delete key: ${keyId}`));
        };
      });
    } catch (error) {
      console.error('❌ Delete key error:', error);
      throw error;
    }
  }

  /**
   * 모든 키 목록 조회
   * @returns {Promise<Array>}
   */
  async listKeys() {
    try {
      await this.init();

      const transaction = this.db.transaction([STORE_NAME], 'readonly');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.getAll();

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          console.log(`✅ Listed ${request.result.length} keys`);
          resolve(request.result);
        };

        request.onerror = () => {
          console.error('❌ Failed to list keys:', request.error);
          reject(new Error('Failed to list keys'));
        };
      });
    } catch (error) {
      console.error('❌ List keys error:', error);
      throw error;
    }
  }

  /**
   * 모든 키 삭제 (주의!)
   * @returns {Promise<void>}
   */
  async clearAllKeys() {
    try {
      await this.init();

      const transaction = this.db.transaction([STORE_NAME], 'readwrite');
      const objectStore = transaction.objectStore(STORE_NAME);
      const request = objectStore.clear();

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          console.log('✅ All keys cleared');
          resolve();
        };

        request.onerror = () => {
          console.error('❌ Failed to clear keys:', request.error);
          reject(new Error('Failed to clear keys'));
        };
      });
    } catch (error) {
      console.error('❌ Clear keys error:', error);
      throw error;
    }
  }

  /**
   * 특정 타입의 키들만 조회
   * @param {string} keyType 키 타입
   * @returns {Promise<Array>}
   */
  async getKeysByType(keyType) {
    try {
      await this.init();

      const transaction = this.db.transaction([STORE_NAME], 'readonly');
      const objectStore = transaction.objectStore(STORE_NAME);
      const index = objectStore.index('keyType');
      const request = index.getAll(keyType);

      return new Promise((resolve, reject) => {
        request.onsuccess = () => {
          console.log(`✅ Found ${request.result.length} keys of type: ${keyType}`);
          resolve(request.result);
        };

        request.onerror = () => {
          console.error(`❌ Failed to get keys by type ${keyType}:`, request.error);
          reject(new Error(`Failed to get keys by type: ${keyType}`));
        };
      });
    } catch (error) {
      console.error('❌ Get keys by type error:', error);
      throw error;
    }
  }

  /**
   * 데이터베이스 닫기
   */
  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.initPromise = null;
      console.log('✅ IndexedDB closed');
    }
  }

  /**
   * 데이터베이스 완전 삭제 (개발/테스트용)
   * @returns {Promise<void>}
   */
  static async deleteDatabase() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase(DB_NAME);

      request.onsuccess = () => {
        console.log('✅ Database deleted');
        resolve();
      };

      request.onerror = () => {
        console.error('❌ Failed to delete database:', request.error);
        reject(new Error('Failed to delete database'));
      };

      request.onblocked = () => {
        console.warn('⚠️ Database deletion blocked');
      };
    });
  }
}

// 싱글톤 인스턴스 export
const indexedDBService = new IndexedDBService();
export default indexedDBService;
