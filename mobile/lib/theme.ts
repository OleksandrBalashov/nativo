export const colors = {
  primary: '#6c8aff',
  primaryLight: '#8ba4ff',
  primaryDark: '#4f6ef5',
  accent: '#22c55e',
  accentLight: '#4ade80',
  /* Liquid Glass — light blue-purple canvas so glass surfaces have depth */
  background: '#eef2ff',
  /* Glass surface: near-white with very slight transparency feel */
  surface: 'rgba(255, 255, 255, 0.92)',
  /* Elevated surface for modals, sheets */
  surfaceElevated: 'rgba(255, 255, 255, 0.96)',
  text: '#111827',
  textSecondary: '#4b5563',
  textMuted: '#6b7280',
  /* Glass-inspired borders: cool blue-tinted grays */
  border: '#dde5f4',
  borderSolid: '#dde5f4',
  borderLight: '#edf2ff',
  success: '#22c55e',
  successBg: '#dcfce7',
  warning: '#f59e0b',
  warningBg: '#fef3c7',
  error: '#ef4444',
  errorBg: '#fee2e2',
  info: '#3b82f6',
  infoBg: '#dbeafe',
};

/** Light theme colors (alias for the default `colors` export) */
export const lightColors: typeof colors = { ...colors };

/** Dark theme colors — WCAG AA compliant, Liquid Glass dark aesthetic */
export const darkColors: typeof colors = {
  // Brand — more saturated so they read clearly on dark backgrounds
  primary: '#7da0ff',
  primaryLight: '#a8bcff',
  primaryDark: '#5a7ef5',
  accent: '#34d399',
  accentLight: '#6ee7b7',

  // Backgrounds — Liquid Glass dark: deep navy with blue tint
  background: '#0c1020',   // Dark canvas with blue tint
  surface: 'rgba(26, 36, 66, 0.88)',      // Glass dark surface
  surfaceElevated: 'rgba(30, 44, 80, 0.92)',

  // Text — WCAG AA or better on surface
  text: '#e8edf5',
  textSecondary: '#95a8c0',
  textMuted: '#7b8fa8',

  // Borders
  border: '#2d3f58',
  borderSolid: '#2d3f58',
  borderLight: '#1f2d42',

  // Semantic tokens
  success: '#3ecf8e',
  successBg: '#0d2d1e',
  warning: '#e2a231',
  warningBg: '#2a1c00',
  error: '#f97066',
  errorBg: '#2d1011',
  info: '#60a8ff',
  infoBg: '#0d1e38',
};

/** Return the correct color palette based on the dark-mode flag */
export function getColors(isDark: boolean): typeof colors {
  return isDark ? darkColors : lightColors;
}

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  '2xl': 32,
  '3xl': 40,
  '4xl': 48,
};

export const borderRadius = {
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 20,
  full: 9999,
};

export const fontSize = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  '2xl': 24,
  '3xl': 30,
  '4xl': 36,
};

export const shadows = {
  sm: {
    shadowColor: '#6c8aff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#6c8aff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 4,
  },
  lg: {
    shadowColor: '#6c8aff',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 7,
  },
};
