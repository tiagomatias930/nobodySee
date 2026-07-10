// Helper functions for base64 encoding/decoding of typed arrays
export function bufferToBase64(buffer: any): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface HiddenFilePayload {
  isFile: true;
  fileName: string;
  mimeType: string;
  fileData: string;
}

export function isFilePayload(payload: string): boolean {
  try {
    const parsed = JSON.parse(payload);
    return (
      parsed &&
      parsed.isFile === true &&
      typeof parsed.fileName === 'string' &&
      typeof parsed.mimeType === 'string' &&
      typeof parsed.fileData === 'string'
    );
  } catch {
    return false;
  }
}

// Derive a cryptographic key from a passcode using PBKDF2
async function deriveKey(passcode: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passcode),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as any,
      iterations: 100000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptedPayload {
  encrypted: true;
  salt: string;
  iv: string;
  ciphertext: string;
}

/**
 * Checks if a string payload is an encrypted payload JSON
 */
export function isEncryptedPayload(payload: string): boolean {
  try {
    const parsed = JSON.parse(payload);
    return (
      parsed &&
      parsed.encrypted === true &&
      typeof parsed.salt === 'string' &&
      typeof parsed.iv === 'string' &&
      typeof parsed.ciphertext === 'string'
    );
  } catch {
    return false;
  }
}

/**
 * Encrypts a message using PBKDF2 and AES-GCM with a user-supplied passcode.
 */
export async function encryptMessage(message: string, passcode: string): Promise<string> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  
  const key = await deriveKey(passcode, salt);
  const ciphertextBuffer = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv
    },
    key,
    encoder.encode(message)
  );
  
  const payload: EncryptedPayload = {
    encrypted: true,
    salt: bufferToBase64(salt),
    iv: bufferToBase64(iv),
    ciphertext: bufferToBase64(ciphertextBuffer)
  };
  
  return JSON.stringify(payload);
}

/**
 * Decrypts an encrypted payload JSON string using the provided passcode.
 */
export async function decryptMessage(encryptedPayloadStr: string, passcode: string): Promise<string> {
  let payload: EncryptedPayload;
  try {
    payload = JSON.parse(encryptedPayloadStr);
  } catch (e) {
    throw new Error('Formato inválido de dados criptografados.');
  }
  
  if (!payload.encrypted || !payload.salt || !payload.iv || !payload.ciphertext) {
    throw new Error('Formato inválido de dados criptografados.');
  }
  
  const salt = new Uint8Array(base64ToBuffer(payload.salt));
  const iv = new Uint8Array(base64ToBuffer(payload.iv));
  const ciphertext = base64ToBuffer(payload.ciphertext);
  
  const key = await deriveKey(passcode, salt);
  
  try {
    const decryptedBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: iv
      },
      key,
      ciphertext
    );
    
    return new TextDecoder().decode(decryptedBuffer);
  } catch (err) {
    throw new Error('Código de acesso incorreto. Tente novamente.');
  }
}
