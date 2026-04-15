import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors as staticColors, getColors } from './theme';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ThemeMode = 'system' | 'light' | 'dark';

export interface ThemeContextValue {
  /** Resolved color palette for the active theme */
  colors: typeof staticColors;
  /** Whether the resolved theme is dark */
  isDark: boolean;
  /** Current user preference: 'system' | 'light' | 'dark' */
  mode: ThemeMode;
  /** Set the theme mode explicitly */
  setMode: (mode: ThemeMode) => void;
  /** Convenience: cycle through system -> light -> dark */
  toggleTheme: () => void;
}

// ---------------------------------------------------------------------------
// Context (default = light so static StyleSheet.create keeps working)
// ---------------------------------------------------------------------------

const ThemeContext = createContext<ThemeContextValue>({
  colors: staticColors,
  isDark: false,
  mode: 'system',
  setMode: () => {},
  toggleTheme: () => {},
});

// ---------------------------------------------------------------------------
// Storage key
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'nativo-theme';

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme(); // 'light' | 'dark' | null
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [loaded, setLoaded] = useState(false);

  // Hydrate saved preference on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((value) => {
        if (value === 'light' || value === 'dark' || value === 'system') {
          setModeState(value);
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  // Persist whenever mode changes (skip initial hydration)
  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
  }, []);

  // Resolve dark flag
  const isDark = useMemo(() => {
    if (mode === 'system') {
      return systemScheme === 'dark';
    }
    return mode === 'dark';
  }, [mode, systemScheme]);

  // Resolve palette
  const themeColors = useMemo(() => getColors(isDark), [isDark]);

  // Cycle helper
  const toggleTheme = useCallback(() => {
    setModeState((prev: ThemeMode) => {
      const order: ThemeMode[] = ['system', 'light', 'dark'];
      const idx = order.indexOf(prev);
      const next = order[(idx + 1) % order.length];
      AsyncStorage.setItem(STORAGE_KEY, next).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({ colors: themeColors, isDark, mode, setMode, toggleTheme }),
    [themeColors, isDark, mode, setMode, toggleTheme],
  );

  // Don't render children until preference is loaded to avoid flash
  if (!loaded) {
    return null;
  }

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
