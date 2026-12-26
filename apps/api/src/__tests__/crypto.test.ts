import { describe, expect, it } from 'vitest';
import {
  constantTimeEqual,
  generateToken,
  hashPassword,
  sha256Hex,
  verifyPassword,
} from '../lib/crypto';

describe('crypto', () => {
  it('hashes password with unique salt and verifies correctly', async () => {
    const first = await hashPassword('MathQuest2026');
    const second = await hashPassword('MathQuest2026');
    expect(first.salt).not.toBe(second.salt);
    expect(first.hash).not.toBe(second.hash);
    expect(await verifyPassword('MathQuest2026', first.hash, first.salt)).toBe(true);
    expect(await verifyPassword('wrong-password', first.hash, first.salt)).toBe(false);
  });

  it('generates unique 64-char hex tokens and stable sha256 digests', async () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
    expect(await sha256Hex(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(await sha256Hex(a)).toBe(await sha256Hex(a));
  });

  it('compares hex strings in constant time', () => {
    expect(constantTimeEqual('abcd', 'abcd')).toBe(true);
    expect(constantTimeEqual('abcd', 'abce')).toBe(false);
    expect(constantTimeEqual('abcd', 'ab')).toBe(false);
  });
});
