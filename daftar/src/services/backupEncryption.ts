import { argon2idAsync } from '@noble/hashes/argon2.js';
import { z } from 'zod';
import { UserError } from '@/lib/errors';
import { BACKUP_APP_ID, MAX_BACKUP_BYTES } from './backup';

export const ENCRYPTED_BACKUP_CONTAINER = 'daftar-encrypted-backup';
export const MAX_ENCRYPTED_BACKUP_BYTES = 70 * 1024 * 1024;
export const MIN_BACKUP_PASSPHRASE_CODE_POINTS = 12;
const MAX_PASSPHRASE_BYTES = 1024;
const AES_TAG_LENGTH = 128;
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const AUTH_TAG_BYTES = AES_TAG_LENGTH / 8;
const KDF_PROFILE = {
  id: 'argon2id-v1-19mib-t2-p1',
  name: 'Argon2id',
  version: 0x13,
  memoryKiB: 19_456,
  iterations: 2,
  parallelism: 1,
  keyLength: 32,
  maxmem: 64 * 1024 * 1024,
} as const;

const EnvelopeSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  container: z.literal(ENCRYPTED_BACKUP_CONTAINER),
  containerVersion: z.literal(1),
  payloadType: z.literal('daftar-backup-json'),
  cipher: z.object({
    name: z.literal('AES-256-GCM'),
    tagLength: z.literal(AES_TAG_LENGTH),
    iv: z.string().min(1).max(32),
  }).strict(),
  kdf: z.object({
    name: z.literal(KDF_PROFILE.name),
    profile: z.literal(KDF_PROFILE.id),
    version: z.literal(KDF_PROFILE.version),
    memoryKiB: z.literal(KDF_PROFILE.memoryKiB),
    iterations: z.literal(KDF_PROFILE.iterations),
    parallelism: z.literal(KDF_PROFILE.parallelism),
    keyLength: z.literal(KDF_PROFILE.keyLength),
    salt: z.string().min(1).max(32),
  }).strict(),
  ciphertext: z.string().min(1).max(MAX_ENCRYPTED_BACKUP_BYTES),
}).strict();

type EncryptedBackupHeader = Omit<z.infer<typeof EnvelopeSchema>, 'ciphertext'>;

function cryptoApi(): Crypto {
  const api = globalThis.crypto;
  if (!api?.subtle || !api.getRandomValues) {
    throw new UserError('این محیط از رمزگذاری امن پشتیبان پشتیبانی نمی‌کند.');
  }
  return api;
}

function validatePassphrase(passphrase: string): Uint8Array {
  const normalized = passphrase.normalize('NFC');
  if ([...normalized].length < MIN_BACKUP_PASSPHRASE_CODE_POINTS) {
    throw new UserError('گذرواژه پشتیبان باید دست‌کم ۱۲ نویسه داشته باشد.');
  }
  const bytes = new TextEncoder().encode(normalized);
  if (bytes.byteLength > MAX_PASSPHRASE_BYTES) {
    bytes.fill(0);
    throw new UserError('گذرواژه پشتیبان بیش از حد طولانی است.');
  }
  return bytes;
}

function encodeBase64Url(bytes: Uint8Array): string {
  // 0x6000 is divisible by 3, so only the final chunk can contain Base64 padding.
  const chunkSize = 0x6000;
  let encoded = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const binary = String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
    encoded += btoa(binary);
  }
  return encoded.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value: string, maxBytes: number): Uint8Array {
  if (!/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1) {
    throw new UserError('ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست.');
  }
  const padding = (4 - (value.length % 4)) % 4;
  const decodedLength = ((value.length + padding) / 4) * 3 - padding;
  if (decodedLength > maxBytes) throw new UserError('حجم فایل پشتیبان بیش از حد مجاز است.');

  // Decode in bounded chunks; atob(value) would create another ~50 MiB binary string.
  const bytes = new Uint8Array(decodedLength);
  const chunkSize = 0x8000; // divisible by 4, so only the last chunk needs padding
  let written = 0;
  try {
    for (let offset = 0; offset < value.length; offset += chunkSize) {
      let chunk = value.slice(offset, offset + chunkSize).replace(/-/g, '+').replace(/_/g, '/');
      if (offset + chunkSize >= value.length) chunk += '='.repeat(padding);
      const binary = atob(chunk);
      for (let i = 0; i < binary.length; i += 1) bytes[written + i] = binary.charCodeAt(i);
      written += binary.length;
    }
  } catch {
    bytes.fill(0);
    throw new UserError('ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست.');
  }
  if (written !== decodedLength) {
    bytes.fill(0);
    throw new UserError('ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست.');
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  if (bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength) return bytes.buffer as ArrayBuffer;
  return bytes.slice().buffer as ArrayBuffer;
}

function canonicalHeader(header: EncryptedBackupHeader): Uint8Array {
  // Construct fields in a fixed order; these exact bytes are authenticated as AES-GCM AAD.
  return new TextEncoder().encode(JSON.stringify({
    app: header.app,
    container: header.container,
    containerVersion: header.containerVersion,
    payloadType: header.payloadType,
    cipher: {
      name: header.cipher.name,
      tagLength: header.cipher.tagLength,
      iv: header.cipher.iv,
    },
    kdf: {
      name: header.kdf.name,
      profile: header.kdf.profile,
      version: header.kdf.version,
      memoryKiB: header.kdf.memoryKiB,
      iterations: header.kdf.iterations,
      parallelism: header.kdf.parallelism,
      keyLength: header.kdf.keyLength,
      salt: header.kdf.salt,
    },
  }));
}

async function deriveAesKey(passphrase: string, salt: Uint8Array, usage: KeyUsage[]): Promise<CryptoKey> {
  const api = cryptoApi();
  const passwordBytes = validatePassphrase(passphrase);
  let derived: Uint8Array | undefined;
  try {
    derived = await argon2idAsync(passwordBytes, salt, {
      m: KDF_PROFILE.memoryKiB,
      t: KDF_PROFILE.iterations,
      p: KDF_PROFILE.parallelism,
      dkLen: KDF_PROFILE.keyLength,
      version: KDF_PROFILE.version,
      maxmem: KDF_PROFILE.maxmem,
      asyncTick: 10,
    });
    return await api.subtle.importKey('raw', toArrayBuffer(derived), { name: 'AES-GCM' }, false, usage);
  } finally {
    passwordBytes.fill(0);
    derived?.fill(0);
  }
}

export function isEncryptedBackupText(text: string): boolean {
  // Our versioned JSON header places the container marker near the beginning.
  // Avoid parsing the entire large ciphertext twice during file selection.
  return /^\s*\{\s*"app"\s*:\s*"daftar-business-manager"\s*,\s*"container"\s*:\s*"daftar-encrypted-backup"/.test(text.slice(0, 512));
}

/** Encrypts the existing validated-backup JSON without changing its inner format/schema version. */
export async function encryptBackupText(plaintext: string, passphrase: string): Promise<string> {
  const api = cryptoApi();
  const plaintextBytes = new TextEncoder().encode(plaintext);
  if (plaintextBytes.byteLength > MAX_BACKUP_BYTES) {
    plaintextBytes.fill(0);
    throw new UserError('حجم محتوای پشتیبان بیش از حد مجاز (۵۰ مگابایت) است.');
  }

  const salt = api.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = api.getRandomValues(new Uint8Array(IV_LENGTH));
  let ciphertextBytes: Uint8Array | undefined;
  try {
    const header: EncryptedBackupHeader = {
      app: BACKUP_APP_ID,
      container: ENCRYPTED_BACKUP_CONTAINER,
      containerVersion: 1,
      payloadType: 'daftar-backup-json',
      cipher: { name: 'AES-256-GCM', tagLength: AES_TAG_LENGTH, iv: encodeBase64Url(iv) },
      kdf: {
        name: KDF_PROFILE.name,
        profile: KDF_PROFILE.id,
        version: KDF_PROFILE.version,
        memoryKiB: KDF_PROFILE.memoryKiB,
        iterations: KDF_PROFILE.iterations,
        parallelism: KDF_PROFILE.parallelism,
        keyLength: KDF_PROFILE.keyLength,
        salt: encodeBase64Url(salt),
      },
    };
    const key = await deriveAesKey(passphrase, salt, ['encrypt']);
    const encrypted = await api.subtle.encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(canonicalHeader(header)), tagLength: AES_TAG_LENGTH },
      key,
      toArrayBuffer(plaintextBytes),
    );
    ciphertextBytes = new Uint8Array(encrypted);
    const output = JSON.stringify({ ...header, ciphertext: encodeBase64Url(ciphertextBytes) });
    // The generated envelope is ASCII-only, so character length equals UTF-8 byte length.\n    if (output.length > MAX_ENCRYPTED_BACKUP_BYTES) {
      throw new UserError('حجم فایل پشتیبان رمزگذاری‌شده بیش از حد مجاز است.');
    }
    return output;
  } finally {
    plaintextBytes.fill(0);
    salt.fill(0);
    iv.fill(0);
    ciphertextBytes?.fill(0);
  }
}

/** Decrypts an encrypted container; authentication failures intentionally share one generic message. */
export async function decryptBackupText(encryptedText: string, passphrase: string): Promise<string> {
  if (encryptedText.length > MAX_ENCRYPTED_BACKUP_BYTES) {
    throw new UserError('حجم فایل پشتیبان رمزگذاری‌شده بیش از حد مجاز است.');
  }
  if (new TextEncoder().encode(encryptedText).byteLength > MAX_ENCRYPTED_BACKUP_BYTES) {
    throw new UserError('حجم فایل پشتیبان رمزگذاری‌شده بیش از حد مجاز است.');
  }

  let raw: unknown;
  try {
    raw = JSON.parse(encryptedText);
  } catch {
    throw new UserError('فایل پشتیبان رمزگذاری‌شده قابل خواندن نیست.');
  }
  const parsed = EnvelopeSchema.safeParse(raw);
  if (!parsed.success) {
    throw new UserError('نسخه یا ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست یا پشتیبانی نمی‌شود.');
  }
  const envelope = parsed.data;
  const salt = decodeBase64Url(envelope.kdf.salt, SALT_LENGTH);
  const iv = decodeBase64Url(envelope.cipher.iv, IV_LENGTH);
  const ciphertext = decodeBase64Url(envelope.ciphertext, MAX_BACKUP_BYTES + AUTH_TAG_BYTES);
  if (salt.length !== SALT_LENGTH || iv.length !== IV_LENGTH || ciphertext.length < AUTH_TAG_BYTES) {
    salt.fill(0);
    iv.fill(0);
    ciphertext.fill(0);
    throw new UserError('ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست.');
  }

  const header: EncryptedBackupHeader = {
    app: envelope.app,
    container: envelope.container,
    containerVersion: envelope.containerVersion,
    payloadType: envelope.payloadType,
    cipher: envelope.cipher,
    kdf: envelope.kdf,
  };
  const api = cryptoApi();
  let plaintextBytes: Uint8Array | undefined;
  try {
    const key = await deriveAesKey(passphrase, salt, ['decrypt']);
    try {
      const decrypted = await api.subtle.decrypt(
        { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: toArrayBuffer(canonicalHeader(header)), tagLength: AES_TAG_LENGTH },
        key,
        toArrayBuffer(ciphertext),
      );
      plaintextBytes = new Uint8Array(decrypted);
      if (plaintextBytes.byteLength > MAX_BACKUP_BYTES) {
        throw new UserError('حجم محتوای پشتیبان بیش از حد مجاز است.');
      }
      return new TextDecoder('utf-8', { fatal: true }).decode(plaintextBytes);
    } catch (error) {
      if (error instanceof UserError) throw error;
      throw new UserError('گذرواژه نادرست است یا فایل پشتیبان آسیب دیده است.');
    }
  } finally {
    salt.fill(0);
    iv.fill(0);
    ciphertext.fill(0);
    plaintextBytes?.fill(0);
  }
}
