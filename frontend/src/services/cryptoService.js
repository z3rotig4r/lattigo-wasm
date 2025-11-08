/**
 * Web Cryptography API 서비스
 * PBKDF2 + AES-GCM으로 FHE 비밀키를 안전하게 암호화/복호화합니다.
 */

const PBKDF2_ITERATIONS = 100000; // OWASP 권장: 100,000+
const AES_KEY_LENGTH = 256; // AES-256
const IV_LENGTH = 12; // GCM mode IV: 12 bytes
const SALT_LENGTH = 16; // Salt: 16 bytes

class CryptoService {
  /**
   * 비밀번호에서 AES 키 유도 (PBKDF2)
   * @param {string} password 사용자 비밀번호
   * @param {Uint8Array} salt Salt 값
   * @returns {Promise<CryptoKey>}
   */
  async deriveKey(password, salt) {
    try {
      // 비밀번호를 ArrayBuffer로 변환
      const encoder = new TextEncoder();
      const passwordBuffer = encoder.encode(password);

      // PBKDF2 키 생성
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        passwordBuffer,
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
      );

      // AES-GCM 키 유도
      const key = await crypto.subtle.deriveKey(
        {
          name: 'PBKDF2',
          salt: salt,
          iterations: PBKDF2_ITERATIONS,
          hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: AES_KEY_LENGTH },
        false, // extractable = false (보안)
        ['encrypt', 'decrypt']
      );

      return key;
    } catch (error) {
      console.error('❌ Key derivation failed:', error);
      throw new Error('Failed to derive encryption key from password');
    }
  }

  /**
   * 데이터 암호화 (AES-GCM)
   * @param {Uint8Array} data 암호화할 데이터
   * @param {string} password 비밀번호
   * @returns {Promise<{encrypted: Uint8Array, salt: Uint8Array, iv: Uint8Array}>}
   */
  async encrypt(data, password) {
    try {
      // Salt 생성 (16 bytes)
      const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));

      // IV 생성 (12 bytes)
      const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));

      // AES 키 유도
      const key = await this.deriveKey(password, salt);

      // 암호화 수행
      const encryptedBuffer = await crypto.subtle.encrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        key,
        data
      );

      return {
        encrypted: new Uint8Array(encryptedBuffer),
        salt: salt,
        iv: iv
      };
    } catch (error) {
      console.error('❌ Encryption failed:', error);
      throw new Error('Failed to encrypt data');
    }
  }

  /**
   * 데이터 복호화 (AES-GCM)
   * @param {Uint8Array} encryptedData 암호화된 데이터
   * @param {string} password 비밀번호
   * @param {Uint8Array} salt Salt 값
   * @param {Uint8Array} iv IV 값
   * @returns {Promise<Uint8Array>}
   */
  async decrypt(encryptedData, password, salt, iv) {
    try {
      // AES 키 유도
      const key = await this.deriveKey(password, salt);

      // 복호화 수행
      const decryptedBuffer = await crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: iv
        },
        key,
        encryptedData
      );

      return new Uint8Array(decryptedBuffer);
    } catch (error) {
      // 비밀번호 오류 또는 데이터 손상
      console.error('❌ Decryption failed:', error);
      if (error.name === 'OperationError') {
        throw new Error('Incorrect password or corrupted data');
      }
      throw new Error('Failed to decrypt data');
    }
  }

  /**
   * 암호화된 데이터를 Base64 문자열로 직렬화
   * @param {Uint8Array} encrypted 
   * @param {Uint8Array} salt 
   * @param {Uint8Array} iv 
   * @returns {string}
   */
  serializeEncrypted(encrypted, salt, iv) {
    // 포맷: salt(16) + iv(12) + encrypted(variable)
    const combined = new Uint8Array(salt.length + iv.length + encrypted.length);
    combined.set(salt, 0);
    combined.set(iv, salt.length);
    combined.set(encrypted, salt.length + iv.length);

    return this._arrayBufferToBase64(combined);
  }

  /**
   * Base64 문자열을 암호화된 데이터로 역직렬화
   * @param {string} base64String 
   * @returns {{encrypted: Uint8Array, salt: Uint8Array, iv: Uint8Array}}
   */
  deserializeEncrypted(base64String) {
    const combined = this._base64ToArrayBuffer(base64String);

    if (combined.length < SALT_LENGTH + IV_LENGTH) {
      throw new Error('Invalid encrypted data format');
    }

    const salt = combined.slice(0, SALT_LENGTH);
    const iv = combined.slice(SALT_LENGTH, SALT_LENGTH + IV_LENGTH);
    const encrypted = combined.slice(SALT_LENGTH + IV_LENGTH);

    return { encrypted, salt, iv };
  }

  /**
   * Uint8Array를 Base64 문자열로 변환
   * @private
   */
  _arrayBufferToBase64(buffer) {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Base64 문자열을 Uint8Array로 변환
   * @private
   */
  _base64ToArrayBuffer(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  /**
   * 비밀번호 강도 검증
   * @param {string} password 
   * @returns {{valid: boolean, message: string}}
   */
  validatePassword(password) {
    if (password.length < 8) {
      return { valid: false, message: 'Password must be at least 8 characters long' };
    }

    if (password.length > 128) {
      return { valid: false, message: 'Password is too long (max 128 characters)' };
    }

    // 강력한 비밀번호 권장 (숫자, 대소문자, 특수문자)
    const hasNumber = /\d/.test(password);
    const hasLower = /[a-z]/.test(password);
    const hasUpper = /[A-Z]/.test(password);
    const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    const strength = [hasNumber, hasLower, hasUpper, hasSpecial].filter(Boolean).length;

    if (strength < 2) {
      return {
        valid: true,
        message: 'Weak password. Consider using numbers, uppercase, lowercase, and special characters.',
        strength: 'weak'
      };
    } else if (strength < 3) {
      return { valid: true, message: 'Moderate password strength', strength: 'moderate' };
    } else {
      return { valid: true, message: 'Strong password', strength: 'strong' };
    }
  }
}

// 싱글톤 인스턴스 export
const cryptoService = new CryptoService();
export default cryptoService;
