import { describe, it, expect } from 'vitest';
import { alertToneClass } from './AlertBanner';

describe('alertToneClass', () => {
  it('returns the amber warning classes', () => {
    expect(alertToneClass('warning')).toBe('bg-amber-400/10 border-amber-400/30 text-amber-300 font-semibold');
  });

  it('returns the red error classes', () => {
    expect(alertToneClass('error')).toBe('bg-rose-500/10 border-rose-500/30 text-rose-300 font-semibold');
  });

  it('returns the info classes', () => {
    expect(alertToneClass('info')).toBe('bg-navy-tint border-accent/25 text-ink');
  });
});
