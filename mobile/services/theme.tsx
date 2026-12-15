/**
 * Theme provider for light/dark mode.
 *
 * Because screens define their styles at module scope using the light COLORS,
 * we expose `useThemedStyles(styles)` which transparently remaps every colour
 * in a style object to its dark counterpart when dark mode is active. Screens
 * only need one extra line to become theme-aware.
 */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { COLORS, DARK_COLORS } from '@/constants/theme';
import { storage } from '@/services/storage';

type ThemeContextValue = {
  isDark: boolean;
  colors: typeof COLORS;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue>({
  isDark: false,
  colors: COLORS,
  toggleTheme: () => {},
});

const THEME_KEY = 'foodlens_theme';

// Map each light colour value to its dark counterpart.
const COLOR_MAP: Record<string, string> = {};
(Object.keys(COLORS) as (keyof typeof COLORS)[]).forEach((key) => {
  COLOR_MAP[COLORS[key].toUpperCase()] = DARK_COLORS[key];
});

// Style properties whose values are colours.
const COLOR_PROPS = new Set([
  'color', 'backgroundColor', 'borderColor', 'borderTopColor', 'borderBottomColor',
  'borderLeftColor', 'borderRightColor', 'shadowColor', 'textDecorationColor',
  'tintColor', 'overlayColor',
]);

function mapColor(value: string): string {
  return COLOR_MAP[value.toUpperCase()] ?? value;
}

function mapStyle(style: any, isDark: boolean): any {
  if (!isDark || style === null || style === undefined) return style;
  if (Array.isArray(style)) return style.map((s) => mapStyle(s, isDark));
  if (typeof style !== 'object') return style;

  const out: Record<string, any> = {};
  for (const [key, value] of Object.entries(style)) {
    if (typeof value === 'string' && COLOR_PROPS.has(key)) {
      out[key] = mapColor(value);
    } else if (value && typeof value === 'object') {
      out[key] = mapStyle(value, isDark);
    } else {
      out[key] = value;
    }
  }
  return out;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const saved = storage.getItem(THEME_KEY);
    if (saved === 'dark') setIsDark(true);
  }, []);

  const toggleTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      storage.setItem(THEME_KEY, next ? 'dark' : 'light');
      return next;
    });
  };

  const value = useMemo<ThemeContextValue>(
    () => ({
      isDark,
      colors: isDark ? DARK_COLORS : COLORS,
      toggleTheme,
    }),
    [isDark]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}

/** Remap a screen's module-scope styles for the active theme. */
export function useThemedStyles<T extends Record<string, any>>(base: T): T {
  const { isDark } = useTheme();
  return useMemo(() => {
    if (!isDark) return base;
    const out: Record<string, any> = {};
    for (const key of Object.keys(base)) {
      out[key] = mapStyle(base[key], true);
    }
    return out as T;
  }, [base, isDark]);
}
