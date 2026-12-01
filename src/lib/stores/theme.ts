import { writable } from 'svelte/store';

export type Theme = 'light' | 'dark';

// Check if we're in browser environment
const isBrowser = typeof window !== 'undefined';

// Browsers can throw on any localStorage access when site data is blocked,
// and on writes when storage is full. The theme is a convenience, so a
// failure here must never stop the app from loading.
function readSavedTheme(): string | null {
  try {
    return localStorage.getItem('theme');
  } catch {
    return null;
  }
}

function saveTheme(theme: Theme) {
  try {
    localStorage.setItem('theme', theme);
  } catch {
    // Not saved. The choice still applies for this visit.
  }
}

// Detect OS/browser preference
function getInitialTheme(): Theme {
  if (!isBrowser) return 'dark';

  // Check if user has a saved preference
  const saved = readSavedTheme();
  if (saved === 'light' || saved === 'dark') return saved;

  return 'dark';
}

function createThemeStore() {
  const { subscribe, set, update } = writable<Theme>(getInitialTheme());

  if (isBrowser && typeof window.matchMedia === 'function') {
    // Listen for OS theme changes
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', (e) => {
      // Only auto-switch if user hasn't manually set a preference
      if (!readSavedTheme()) {
        set(e.matches ? 'dark' : 'light');
      }
    });
  }

  return {
    subscribe,
    set: (theme: Theme) => {
      if (isBrowser) {
        saveTheme(theme);
        document.documentElement.setAttribute('data-theme', theme);
      }
      set(theme);
    },
    toggle: () => {
      update(current => {
        const newTheme = current === 'light' ? 'dark' : 'light';
        if (isBrowser) {
          saveTheme(newTheme);
          document.documentElement.setAttribute('data-theme', newTheme);
        }
        return newTheme;
      });
    }
  };
}

export const theme = createThemeStore();
