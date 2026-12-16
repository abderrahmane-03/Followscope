import {createCipheriv, createDecipheriv, randomBytes} from 'node:crypto';
function key(): Buffer {
  const secret = process.env.APP_ENCRYPTION_KEY;
  if (!secret) throw new Error('APP_ENCRYPTION_KEY is not configured');
  const parsed = Buffer.from(secret, 'base64');
  if (parsed.length !== 32) throw new Error('APP_ENCRYPTION_KEY must be base64 for 32 bytes');
  return parsed;
}
export function encryptToken(raw: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm',key(),iv);
  const encrypted = Buffer.concat([cipher.update(raw,'utf8'),cipher.final()]);
  return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
}
export function decryptToken(value: string): string {
  const parts = value.split('.');
  if (parts.length !== 3) throw new Error('Malformed encrypted credential');
  const [iv, tag, cipherText] = parts.map(x => Buffer.from(x,'base64url'));
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(cipherText),decipher.final()]).toString('utf8');
}
