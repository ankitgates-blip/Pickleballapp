import { describe, it, expect } from 'vitest';
import { whatsAppShareUrl } from './whatsapp';

describe('whatsAppShareUrl', () => {
  it('encodes emoji, newlines and links into a wa.me chat-picker link', () => {
    const url = whatsAppShareUrl('✅ IN (1)\n1. Ana & Ben\n👉 https://x.com/t/1?a=b');
    expect(url.startsWith('https://wa.me/?text=')).toBe(true);
    expect(decodeURIComponent(url.slice('https://wa.me/?text='.length))).toBe(
      '✅ IN (1)\n1. Ana & Ben\n👉 https://x.com/t/1?a=b'
    );
    expect(url).not.toContain('\n');
    expect(url).not.toContain('&');
  });
});
