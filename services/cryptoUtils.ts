/**
 * cryptoUtils.ts — AES-GCM encryption/decryption for API keys stored in Firestore.
 * 
 * This is obfuscation-level security (key is derived from a static passphrase in the code).
 * It prevents plain-text keys from being visible in Firestore console/exports,
 * but is NOT enterprise-grade security since the passphrase is in the client bundle.
 */

const PASSPHRASE = 'direkapin-omni-brain-2024-secure';
const SALT = new TextEncoder().encode('direkapin-salt-v1');

async function deriveKey(): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(PASSPHRASE),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: SALT,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a plain-text API key into a base64 string (iv + ciphertext).
 */
export async function encryptApiKey(plainText: string): Promise<string> {
  if (!plainText) return '';
  const key = await deriveKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plainText);

  const cipherBuffer = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  // Combine iv + ciphertext into one array, then base64
  const combined = new Uint8Array(iv.byteLength + cipherBuffer.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(cipherBuffer), iv.byteLength);

  let binary = '';
  for (let i = 0; i < combined.byteLength; i++) {
    binary += String.fromCharCode(combined[i]);
  }
  return btoa(binary);
}

/**
 * Decrypt a base64 encrypted string back to plain text.
 */
export async function decryptApiKey(cipherText: string): Promise<string> {
  if (!cipherText) return '';
  try {
    const key = await deriveKey();
    const binaryStr = atob(cipherText);
    const combined = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      combined[i] = binaryStr.charCodeAt(i);
    }

    const iv = combined.slice(0, 12);
    const data = combined.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      data
    );

    return new TextDecoder().decode(decrypted);
  } catch (err) {
    console.error('Failed to decrypt API key:', err);
    return '';
  }
}
