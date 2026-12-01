import { describe, it, expect, vi } from 'vitest';
import { get } from 'svelte/store';

// Some browsers throw on any localStorage access when site data is blocked
// (strict privacy settings, some embedded views). The theme store is imported
// by the root component, so a throw here would leave the page blank.
const blocked = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};

Object.defineProperty(window, 'localStorage', {
  configurable: true,
  get: blocked,
});

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })),
});

describe('theme store when storage is blocked', () => {
  it('loads with the default theme instead of throwing', async () => {
    const { theme } = await import('../theme');
    expect(get(theme)).toBe('dark');
  });

  it('still switches theme for the current visit', async () => {
    const { theme } = await import('../theme');
    expect(() => theme.set('light')).not.toThrow();
    expect(get(theme)).toBe('light');
    expect(() => theme.toggle()).not.toThrow();
    expect(get(theme)).toBe('dark');
  });

  it('does not throw when the system theme changes', async () => {
    const calls = vi.mocked(window.matchMedia).mock.results;
    await import('../theme');
    const listener = vi.mocked(calls[0].value.addEventListener).mock.calls[0][1];
    expect(() => listener({ matches: false })).not.toThrow();
  });
});
