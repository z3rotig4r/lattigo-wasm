/**
 * IndexedDB 디버그 및 테스트 유틸리티
 * 브라우저 콘솔에서 IndexedDB 상태를 확인하고 테스트할 수 있습니다.
 */

import indexedDBService from './indexedDBService';

class IndexedDBDebug {
  /**
   * 모든 저장된 키 목록 출력
   */
  async listAllKeys() {
    try {
      await indexedDBService.init();
      const keys = await indexedDBService.listKeys();
      
      console.log('📦 IndexedDB Keys Summary:');
      console.log(`Total Keys: ${keys.length}`);
      console.log('─'.repeat(80));
      
      if (keys.length === 0) {
        console.log('❌ No keys found in database');
        return [];
      }

      keys.forEach((key, index) => {
        console.log(`\n[${index + 1}] ${key.id}`);
        console.log(`  Type: ${key.keyType}`);
        console.log(`  Size: ${this._formatBytes(key.data.length)}`);
        console.log(`  Created: ${new Date(key.timestamp).toLocaleString()}`);
        if (key.metadata) {
          console.log(`  Metadata:`, key.metadata);
        }
      });

      console.log('\n' + '─'.repeat(80));
      return keys;
    } catch (error) {
      console.error('❌ Failed to list keys:', error);
      throw error;
    }
  }

  /**
   * 키 타입별로 그룹화하여 출력
   */
  async listKeysByType() {
    try {
      const keys = await indexedDBService.listKeys();
      const grouped = {};

      keys.forEach(key => {
        if (!grouped[key.keyType]) {
          grouped[key.keyType] = [];
        }
        grouped[key.keyType].push(key);
      });

      console.log('📊 Keys Grouped by Type:');
      console.log('─'.repeat(80));

      for (const [type, typeKeys] of Object.entries(grouped)) {
        console.log(`\n🔑 ${type.toUpperCase()} (${typeKeys.length} keys)`);
        const totalSize = typeKeys.reduce((sum, k) => sum + k.data.length, 0);
        console.log(`  Total Size: ${this._formatBytes(totalSize)}`);
        
        typeKeys.forEach(key => {
          console.log(`    - ${key.id}: ${this._formatBytes(key.data.length)}`);
        });
      }

      console.log('\n' + '─'.repeat(80));
      return grouped;
    } catch (error) {
      console.error('❌ Failed to group keys:', error);
      throw error;
    }
  }

  /**
   * 특정 키의 상세 정보 출력
   */
  async inspectKey(keyId) {
    try {
      await indexedDBService.init();
      const key = await indexedDBService.loadKey(keyId);

      if (!key) {
        console.log(`❌ Key "${keyId}" not found`);
        return null;
      }

      console.log(`🔍 Key Inspection: ${keyId}`);
      console.log('─'.repeat(80));
      console.log(`Type: ${key.keyType}`);
      console.log(`Size: ${this._formatBytes(key.data.length)} (${key.data.length} bytes)`);
      console.log(`Created: ${new Date(key.timestamp).toLocaleString()}`);
      console.log(`Data Type: ${key.data.constructor.name}`);
      
      if (key.metadata) {
        console.log('\nMetadata:');
        for (const [k, v] of Object.entries(key.metadata)) {
          console.log(`  ${k}: ${v}`);
        }
      }

      // 데이터 미리보기 (처음 100바이트)
      console.log('\nData Preview (first 100 bytes):');
      const preview = Array.from(key.data.slice(0, 100))
        .map(b => b.toString(16).padStart(2, '0'))
        .join(' ');
      console.log(`  ${preview}${key.data.length > 100 ? '...' : ''}`);

      console.log('─'.repeat(80));
      return key;
    } catch (error) {
      console.error('❌ Failed to inspect key:', error);
      throw error;
    }
  }

  /**
   * 데이터베이스 전체 통계
   */
  async getDatabaseStats() {
    try {
      await indexedDBService.init();
      const keys = await indexedDBService.listKeys();

      const stats = {
        totalKeys: keys.length,
        totalSize: keys.reduce((sum, k) => sum + k.data.length, 0),
        keysByType: {},
        oldestKey: null,
        newestKey: null
      };

      // 타입별 통계
      keys.forEach(key => {
        if (!stats.keysByType[key.keyType]) {
          stats.keysByType[key.keyType] = { count: 0, size: 0 };
        }
        stats.keysByType[key.keyType].count++;
        stats.keysByType[key.keyType].size += key.data.length;
      });

      // 가장 오래된/최신 키
      if (keys.length > 0) {
        const sorted = [...keys].sort((a, b) => a.timestamp - b.timestamp);
        stats.oldestKey = {
          id: sorted[0].id,
          date: new Date(sorted[0].timestamp).toLocaleString()
        };
        stats.newestKey = {
          id: sorted[sorted.length - 1].id,
          date: new Date(sorted[sorted.length - 1].timestamp).toLocaleString()
        };
      }

      console.log('📈 Database Statistics:');
      console.log('─'.repeat(80));
      console.log(`Total Keys: ${stats.totalKeys}`);
      console.log(`Total Size: ${this._formatBytes(stats.totalSize)}`);
      console.log(`\nKeys by Type:`);
      for (const [type, data] of Object.entries(stats.keysByType)) {
        console.log(`  ${type}: ${data.count} keys (${this._formatBytes(data.size)})`);
      }
      
      if (stats.oldestKey) {
        console.log(`\nOldest Key: ${stats.oldestKey.id} (${stats.oldestKey.date})`);
        console.log(`Newest Key: ${stats.newestKey.id} (${stats.newestKey.date})`);
      }
      
      console.log('─'.repeat(80));
      return stats;
    } catch (error) {
      console.error('❌ Failed to get database stats:', error);
      throw error;
    }
  }

  /**
   * 특정 키 삭제 (확인 포함)
   */
  async deleteKey(keyId, confirm = false) {
    if (!confirm) {
      console.warn(`⚠️  Use deleteKey('${keyId}', true) to confirm deletion`);
      return false;
    }

    try {
      await indexedDBService.init();
      await indexedDBService.deleteKey(keyId);
      console.log(`✅ Key "${keyId}" deleted successfully`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to delete key "${keyId}":`, error);
      throw error;
    }
  }

  /**
   * 모든 키 삭제 (확인 포함)
   */
  async clearAll(confirm = false) {
    if (!confirm) {
      console.warn('⚠️  Use clearAll(true) to confirm clearing all keys');
      return false;
    }

    try {
      await indexedDBService.init();
      await indexedDBService.clearAllKeys();
      console.log('✅ All keys cleared successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to clear all keys:', error);
      throw error;
    }
  }

  /**
   * 데이터베이스 완전 삭제 (확인 포함)
   */
  async deleteDatabase(confirm = false) {
    if (!confirm) {
      console.warn('⚠️  Use deleteDatabase(true) to confirm database deletion');
      return false;
    }

    try {
      await indexedDBService.deleteDatabase();
      console.log('✅ Database deleted successfully');
      return true;
    } catch (error) {
      console.error('❌ Failed to delete database:', error);
      throw error;
    }
  }

  /**
   * 키 검증 (암호화된 데이터 형식 확인)
   */
  async validateKeys() {
    try {
      await indexedDBService.init();
      const keys = await indexedDBService.listKeys();

      console.log('🔬 Validating Keys...');
      console.log('─'.repeat(80));

      let validCount = 0;
      let invalidCount = 0;

      for (const key of keys) {
        const isValid = this._validateKeyFormat(key);
        if (isValid) {
          validCount++;
          console.log(`✅ ${key.id}: Valid`);
        } else {
          invalidCount++;
          console.log(`❌ ${key.id}: Invalid format`);
        }
      }

      console.log('\n' + '─'.repeat(80));
      console.log(`Valid: ${validCount} | Invalid: ${invalidCount}`);
      
      return { valid: validCount, invalid: invalidCount };
    } catch (error) {
      console.error('❌ Failed to validate keys:', error);
      throw error;
    }
  }

  /**
   * 데이터 무결성 체크
   */
  _validateKeyFormat(key) {
    // 기본 필드 확인
    if (!key.id || !key.keyType || !key.data || !key.timestamp) {
      return false;
    }

    // 데이터가 Uint8Array 또는 문자열인지 확인
    if (!(key.data instanceof Uint8Array) && typeof key.data !== 'string') {
      return false;
    }

    // 데이터 크기 확인 (최소 28바이트: salt(16) + iv(12))
    if (key.data.length < 28) {
      return false;
    }

    return true;
  }

  /**
   * 바이트를 읽기 쉬운 형식으로 변환
   */
  _formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  /**
   * 도움말 출력
   */
  help() {
    console.log('🛠️  IndexedDB Debug Utility - Available Commands:');
    console.log('─'.repeat(80));
    console.log('listAllKeys()          - 모든 키 목록 출력');
    console.log('listKeysByType()       - 키 타입별로 그룹화하여 출력');
    console.log('inspectKey(keyId)      - 특정 키의 상세 정보 출력');
    console.log('getDatabaseStats()     - 데이터베이스 통계 출력');
    console.log('validateKeys()         - 모든 키의 형식 검증');
    console.log('deleteKey(keyId, true) - 특정 키 삭제 (확인 필요)');
    console.log('clearAll(true)         - 모든 키 삭제 (확인 필요)');
    console.log('deleteDatabase(true)   - 데이터베이스 완전 삭제 (확인 필요)');
    console.log('help()                 - 이 도움말 출력');
    console.log('─'.repeat(80));
    console.log('\n💡 Example:');
    console.log('  await dbDebug.listAllKeys()');
    console.log('  await dbDebug.inspectKey("secret_key")');
    console.log('  await dbDebug.getDatabaseStats()');
  }
}

// 싱글톤 인스턴스 export
const dbDebug = new IndexedDBDebug();
export default dbDebug;

// 전역 객체로도 노출 (콘솔에서 바로 사용 가능)
if (typeof window !== 'undefined') {
  window.dbDebug = dbDebug;
  console.log('💡 IndexedDB Debug Utility loaded! Type "dbDebug.help()" for commands');
}
