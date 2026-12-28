import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { env } from '../config/env.js';

function key(): Buffer {
  if (env.VERIFICATION_ENCRYPTION_KEY) {
    const value = Buffer.from(env.VERIFICATION_ENCRYPTION_KEY, 'base64');
    if (value.length !== 32)
      throw new Error('VERIFICATION_ENCRYPTION_KEY must decode to exactly 32 bytes');
    return value;
  }
  // Development/test fallback. Production always requires the dedicated key.
  return createHash('sha256')
    .update(env.JWT_SECRET ?? 'development-only-verification-key')
    .digest();
}

export function encryptVerificationValue(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64url');
}

export function decryptVerificationValue(value: string): string {
  const payload = Buffer.from(value, 'base64url');
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const encrypted = payload.subarray(28);
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}
