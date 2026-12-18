// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  decryptBackupText,
  encryptBackupText,
  isEncryptedBackupText,
} from '../backupEncryption';

const passphrase = 'عبارت عبور امن و منحصربه‌فرد برای آزمایش';
const plaintext = JSON.stringify({
  app: 'daftar-business-manager',
  format: 1,
  schemaVersion: 1,
  exportedAt: '2026-12-18T00:00:00.000Z',
  mode: 'real',
  counts: { customers: 1 },
  tables: { customers: [{ id: 'customer-1', fullName: 'مشتری آزمایشی' }] },
});

describe('encrypted backup container', () => {
  it('round-trips an existing plaintext backup payload and keeps business metadata encrypted', async () => {
    const encrypted = await encryptBackupText(plaintext, passphrase);
    const envelope = JSON.parse(encrypted) as Record<string, unknown>;

    expect(isEncryptedBackupText(encrypted)).toBe(true);
    expect(envelope).toMatchObject({
      app: 'daftar-business-manager',
      container: 'daftar-encrypted-backup',
      containerVersion: 1,
      payloadType: 'daftar-backup-json',
    });
    expect(envelope).not.toHaveProperty('counts');
    expect(envelope).not.toHaveProperty('exportedAt');
    expect(envelope).not.toHaveProperty('mode');
    expect(envelope).not.toHaveProperty('tables');
    await expect(decryptBackupText(encrypted, passphrase)).resolves.toBe(plaintext);
  });

  it('round-trips ciphertext across bounded Base64 chunks', async () => {
    const largePlaintext = JSON.stringify({ payload: 'x'.repeat(50_000) });
    const encrypted = await encryptBackupText(largePlaintext, passphrase);
    await expect(decryptBackupText(encrypted, passphrase)).resolves.toBe(largePlaintext);
  });

  it('normalizes Unicode passphrases consistently without trimming', async () => {
    const decomposed = 'Cafe\u0301 عبارت عبور طولانی و آزمایشی';
    const composed = decomposed.normalize('NFC');
    const encrypted = await encryptBackupText(plaintext, decomposed);
    await expect(decryptBackupText(encrypted, composed)).resolves.toBe(plaintext);
  });

  it('rejects a wrong passphrase with a generic authentication error', async () => {
    const encrypted = await encryptBackupText(plaintext, passphrase);
    await expect(decryptBackupText(encrypted, 'یک گذرواژه کاملاً اشتباه و طولانی'))
      .rejects.toThrow('گذرواژه نادرست است یا فایل پشتیبان آسیب دیده است.');
  });

  it('rejects ciphertext tampering', async () => {
    const envelope = JSON.parse(await encryptBackupText(plaintext, passphrase));
    envelope.ciphertext = (envelope.ciphertext[0] === 'A' ? 'B' : 'A') + envelope.ciphertext.slice(1);
    await expect(decryptBackupText(JSON.stringify(envelope), passphrase))
      .rejects.toThrow('گذرواژه نادرست است یا فایل پشتیبان آسیب دیده است.');
  });

  it('rejects authenticated-header tampering', async () => {
    const envelope = JSON.parse(await encryptBackupText(plaintext, passphrase));
    envelope.cipher.iv = (envelope.cipher.iv[0] === 'A' ? 'B' : 'A') + envelope.cipher.iv.slice(1);
    await expect(decryptBackupText(JSON.stringify(envelope), passphrase))
      .rejects.toThrow('گذرواژه نادرست است یا فایل پشتیبان آسیب دیده است.');
  });

  it('rejects unknown container versions and KDF profiles before deriving a key', async () => {
    const envelope = JSON.parse(await encryptBackupText(plaintext, passphrase));
    envelope.containerVersion = 2;
    await expect(decryptBackupText(JSON.stringify(envelope), passphrase))
      .rejects.toThrow('نسخه یا ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست یا پشتیبانی نمی‌شود.');

    const second = JSON.parse(await encryptBackupText(plaintext, passphrase));
    second.kdf.memoryKiB = 999_999;
    await expect(decryptBackupText(JSON.stringify(second), passphrase))
      .rejects.toThrow('نسخه یا ساختار فایل پشتیبان رمزگذاری‌شده معتبر نیست یا پشتیبانی نمی‌شود.');
  });

  it('rejects short passphrases and does not misclassify plaintext JSON', async () => {
    await expect(encryptBackupText(plaintext, 'short'))
      .rejects.toThrow('گذرواژه پشتیبان باید دست‌کم ۱۲ نویسه داشته باشد.');
    expect(isEncryptedBackupText(plaintext)).toBe(false);
    const plainNoteWithMarker = JSON.stringify({
      app: 'daftar-business-manager',
      format: 1,
      note: '"container":"daftar-encrypted-backup"',
    });
    expect(isEncryptedBackupText(plainNoteWithMarker)).toBe(false);
  });
});
