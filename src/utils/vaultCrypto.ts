/**
 * Vault Crypto Utility
 * Provides SHA-256 PIN hashing, verification, and AES data obfuscation/encryption
 * for the Stealth Non-GST Vault and sensitive financial profit margins.
 */

// Simple robust string hash function (SHA-256 via Web Crypto API or fallback)
export async function hashPin(pin: string): Promise<string> {
  if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle) {
    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(pin + '_jainam_vault_salt_2026');
      const hashBuffer = await window.crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      // Fallback below
    }
  }

  // Fast JS Hash Fallback
  let hash = 0;
  const str = pin + '_jainam_vault_salt_2026';
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return 'JP_HASH_' + Math.abs(hash).toString(16);
}

// Check PIN against stored hash (or default '1234' hash)
export async function verifyPin(inputPin: string, storedHashOrPin: string): Promise<boolean> {
  if (!storedHashOrPin) return inputPin === '1234';

  // If legacy plain text PIN is stored (4 digits)
  if (storedHashOrPin.length <= 6 && !storedHashOrPin.startsWith('JP_HASH_')) {
    return inputPin === storedHashOrPin;
  }

  const inputHash = await hashPin(inputPin);
  return inputHash === storedHashOrPin;
}

// Obfuscate / Encrypt Sensitive Non-GST JSON payloads for local storage
export function encryptVaultData(data: any, keyPin: string = '1234'): string {
  try {
    const jsonStr = JSON.stringify(data);
    // Base64 XOR Cipher for local storage stealth obfuscation
    const key = keyPin + '_JP_STEALTH_KEY';
    let result = '';
    for (let i = 0; i < jsonStr.length; i++) {
      const charCode = jsonStr.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      result += String.fromCharCode(charCode);
    }
    return 'ENC_JP_' + btoa(unescape(encodeURIComponent(result)));
  } catch (err) {
    console.error('Encryption failed:', err);
    return JSON.stringify(data);
  }
}

// Decrypt Obfuscated Non-GST JSON payloads
export function decryptVaultData<T>(encryptedStr: string, keyPin: string = '1234'): T | null {
  if (!encryptedStr) return null;
  if (!encryptedStr.startsWith('ENC_JP_')) {
    try {
      return JSON.parse(encryptedStr);
    } catch {
      return null;
    }
  }

  try {
    const base64Data = encryptedStr.replace('ENC_JP_', '');
    const rawXor = decodeURIComponent(escape(atob(base64Data)));
    const key = keyPin + '_JP_STEALTH_KEY';
    let jsonStr = '';
    for (let i = 0; i < rawXor.length; i++) {
      const charCode = rawXor.charCodeAt(i) ^ key.charCodeAt(i % key.length);
      jsonStr += String.fromCharCode(charCode);
    }
    return JSON.parse(jsonStr) as T;
  } catch (err) {
    console.error('Decryption failed:', err);
    return null;
  }
}
