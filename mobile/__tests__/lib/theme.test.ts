import {
  colors,
  lightColors,
  darkColors,
  getColors,
  spacing,
  borderRadius,
  fontSize,
  shadows,
} from '@/lib/theme';

// ---------------------------------------------------------------------------
// colors
// ---------------------------------------------------------------------------
describe('colors', () => {
  const requiredColorKeys = [
    'primary',
    'primaryLight',
    'primaryDark',
    'accent',
    'accentLight',
    'background',
    'surface',
    'text',
    'textSecondary',
    'textMuted',
    'border',
    'borderLight',
    'success',
    'successBg',
    'warning',
    'warningBg',
    'error',
    'errorBg',
    'info',
    'infoBg',
  ];

  it('has all required color keys', () => {
    requiredColorKeys.forEach((key) => {
      expect(colors).toHaveProperty(key);
    });
  });

  it('all color values are non-empty strings', () => {
    Object.values(colors).forEach((value) => {
      expect(typeof value).toBe('string');
      expect(value.length).toBeGreaterThan(0);
    });
  });

  it('all color values look like hex colors', () => {
    Object.values(colors).forEach((value) => {
      expect(value).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    });
  });
});

// ---------------------------------------------------------------------------
// lightColors / darkColors
// ---------------------------------------------------------------------------
describe('lightColors', () => {
  it('has the same keys as colors', () => {
    const colorKeys = Object.keys(colors);
    const lightKeys = Object.keys(lightColors);
    expect(lightKeys).toEqual(colorKeys);
  });

  it('has the same values as the default colors export', () => {
    Object.keys(colors).forEach((key) => {
      expect(lightColors[key as keyof typeof lightColors]).toBe(
        colors[key as keyof typeof colors]
      );
    });
  });
});

describe('darkColors', () => {
  it('has the same keys as colors', () => {
    const colorKeys = Object.keys(colors).sort();
    const darkKeys = Object.keys(darkColors).sort();
    expect(darkKeys).toEqual(colorKeys);
  });

  it('all values are hex color strings', () => {
    Object.values(darkColors).forEach((value) => {
      expect(value).toMatch(/^#[0-9a-fA-F]{3,8}$/);
    });
  });

  it('has different background/surface than light theme', () => {
    expect(darkColors.background).not.toBe(colors.background);
    expect(darkColors.surface).not.toBe(colors.surface);
  });
});

// ---------------------------------------------------------------------------
// getColors
// ---------------------------------------------------------------------------
describe('getColors', () => {
  it('returns light colors when isDark is false', () => {
    const result = getColors(false);
    expect(result).toEqual(lightColors);
  });

  it('returns dark colors when isDark is true', () => {
    const result = getColors(true);
    expect(result).toEqual(darkColors);
  });
});

// ---------------------------------------------------------------------------
// spacing
// ---------------------------------------------------------------------------
describe('spacing', () => {
  it('has expected keys', () => {
    expect(spacing).toHaveProperty('xs');
    expect(spacing).toHaveProperty('sm');
    expect(spacing).toHaveProperty('md');
    expect(spacing).toHaveProperty('base');
    expect(spacing).toHaveProperty('lg');
    expect(spacing).toHaveProperty('xl');
    expect(spacing).toHaveProperty('2xl');
    expect(spacing).toHaveProperty('3xl');
    expect(spacing).toHaveProperty('4xl');
  });

  it('all values are positive numbers', () => {
    Object.values(spacing).forEach((value) => {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThan(0);
    });
  });

  it('values are in ascending order', () => {
    const orderedKeys: (keyof typeof spacing)[] = [
      'xs', 'sm', 'md', 'base', 'lg', 'xl', '2xl', '3xl', '4xl',
    ];
    for (let i = 1; i < orderedKeys.length; i++) {
      expect(spacing[orderedKeys[i]]).toBeGreaterThan(spacing[orderedKeys[i - 1]]);
    }
  });
});

// ---------------------------------------------------------------------------
// borderRadius
// ---------------------------------------------------------------------------
describe('borderRadius', () => {
  it('has expected keys', () => {
    expect(borderRadius).toHaveProperty('sm');
    expect(borderRadius).toHaveProperty('md');
    expect(borderRadius).toHaveProperty('lg');
    expect(borderRadius).toHaveProperty('xl');
    expect(borderRadius).toHaveProperty('2xl');
    expect(borderRadius).toHaveProperty('full');
  });

  it('all values are non-negative numbers', () => {
    Object.values(borderRadius).forEach((value) => {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThanOrEqual(0);
    });
  });

  it('full is a very large value (9999)', () => {
    expect(borderRadius.full).toBe(9999);
  });

  it('values increase from sm to 2xl', () => {
    expect(borderRadius.md).toBeGreaterThan(borderRadius.sm);
    expect(borderRadius.lg).toBeGreaterThan(borderRadius.md);
    expect(borderRadius.xl).toBeGreaterThan(borderRadius.lg);
    expect(borderRadius['2xl']).toBeGreaterThan(borderRadius.xl);
  });
});

// ---------------------------------------------------------------------------
// fontSize
// ---------------------------------------------------------------------------
describe('fontSize', () => {
  it('has expected keys', () => {
    expect(fontSize).toHaveProperty('xs');
    expect(fontSize).toHaveProperty('sm');
    expect(fontSize).toHaveProperty('base');
    expect(fontSize).toHaveProperty('lg');
    expect(fontSize).toHaveProperty('xl');
    expect(fontSize).toHaveProperty('2xl');
    expect(fontSize).toHaveProperty('3xl');
    expect(fontSize).toHaveProperty('4xl');
  });

  it('all values are positive numbers', () => {
    Object.values(fontSize).forEach((value) => {
      expect(typeof value).toBe('number');
      expect(value).toBeGreaterThan(0);
    });
  });

  it('base font size is 16', () => {
    expect(fontSize.base).toBe(16);
  });
});

// ---------------------------------------------------------------------------
// shadows
// ---------------------------------------------------------------------------
describe('shadows', () => {
  it('has sm, md, and lg keys', () => {
    expect(shadows).toHaveProperty('sm');
    expect(shadows).toHaveProperty('md');
    expect(shadows).toHaveProperty('lg');
  });

  it('each shadow has required properties', () => {
    ['sm', 'md', 'lg'].forEach((size) => {
      const shadow = shadows[size as keyof typeof shadows];
      expect(shadow).toHaveProperty('shadowColor');
      expect(shadow).toHaveProperty('shadowOffset');
      expect(shadow).toHaveProperty('shadowOpacity');
      expect(shadow).toHaveProperty('shadowRadius');
      expect(shadow).toHaveProperty('elevation');
    });
  });

  it('elevation increases with shadow size', () => {
    expect(shadows.md.elevation).toBeGreaterThan(shadows.sm.elevation);
    expect(shadows.lg.elevation).toBeGreaterThan(shadows.md.elevation);
  });

  it('shadow offset has valid structure', () => {
    ['sm', 'md', 'lg'].forEach((size) => {
      const shadow = shadows[size as keyof typeof shadows];
      expect(shadow.shadowOffset).toHaveProperty('width');
      expect(shadow.shadowOffset).toHaveProperty('height');
      expect(typeof shadow.shadowOffset.width).toBe('number');
      expect(typeof shadow.shadowOffset.height).toBe('number');
    });
  });
});
