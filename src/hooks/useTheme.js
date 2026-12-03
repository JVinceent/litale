import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'litale-theme';

/**
 * Light / dark theme. The `dark` class on <html> swaps every colour token
 * (see src/index.css). index.html applies the saved choice before React loads,
 * so the page never flashes the wrong theme.
 */
export function useTheme() {
  const [theme, setTheme] = useState(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // private mode / blocked storage — the toggle still works for this visit
    }
  }, [theme]);

  const toggleTheme = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), []);

  return { theme, toggleTheme };
}
